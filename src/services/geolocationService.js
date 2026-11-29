export const ACCURACY_THRESHOLDS = {
  GOOD_METERS: 50,
  LOW_WARNING_METERS: 100,
  UNRELIABLE_METERS: 250,
};

export function isGeolocationSupported() {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function classifyGpsAccuracy(accuracyMeters) {
  if (typeof accuracyMeters !== 'number' || Number.isNaN(accuracyMeters)) {
    return 'unknown';
  }
  if (accuracyMeters <= ACCURACY_THRESHOLDS.GOOD_METERS) return 'good';
  if (accuracyMeters <= ACCURACY_THRESHOLDS.LOW_WARNING_METERS) return 'moderate';
  if (accuracyMeters <= ACCURACY_THRESHOLDS.UNRELIABLE_METERS) return 'low';
  return 'unreliable';
}

function normalizeGeolocationError(err) {
  if (!err) return { type: 'unavailable', message: 'Location unavailable' };
  switch (err.code) {
    case 1: // PERMISSION_DENIED
      return { type: 'permission-denied', message: err.message };
    case 2: // POSITION_UNAVAILABLE
      return { type: 'unavailable', message: err.message };
    case 3: // TIMEOUT
      return { type: 'timeout', message: err.message };
    default:
      return { type: 'unavailable', message: err.message };
  }
}

function formatPosition(position) {
  const { latitude, longitude, accuracy, heading, speed } = position.coords;
  return {
    lat: latitude,
    lon: longitude,
    accuracy: typeof accuracy === 'number' ? Math.round(accuracy) : null,
    accuracyLevel: classifyGpsAccuracy(accuracy),
    heading: typeof heading === 'number' && !Number.isNaN(heading) ? heading : null,
    speed: typeof speed === 'number' && !Number.isNaN(speed) ? speed : null,
    timestamp: position.timestamp || Date.now(),
  };
}

export function requestCurrentPosition({ timeout = 15000, maximumAge = 0 } = {}) {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject({ type: 'unsupported', message: 'Geolocation API not supported' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(formatPosition(pos)),
      (err) => reject(normalizeGeolocationError(err)),
      {
        enableHighAccuracy: true,
        timeout,
        maximumAge,
      }
    );
  });
}

/**
 * Acquire a real GPS position reliable enough for pedestrian routing.
 * Refines coarse IP-level fixes (e.g., ±100000m) by watching high-accuracy updates
 * until targetAccuracyMeters is met or maxAcceptableMeters is satisfied before timeout.
 * Never fabricates coordinates or accuracy.
 */
export function acquireReliablePosition({
  targetAccuracyMeters = ACCURACY_THRESHOLDS.LOW_WARNING_METERS,
  maxAcceptableMeters = ACCURACY_THRESHOLDS.UNRELIABLE_METERS,
  timeoutMs = 12000,
  onProgress,
} = {}) {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject({ type: 'unsupported', message: 'Geolocation API not supported' });
      return;
    }

    let bestPos = null;
    let settled = false;
    let watchId = null;
    let timerId = null;

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const finishSuccess = (pos) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(pos);
    };

    const finishReject = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    timerId = setTimeout(() => {
      if (bestPos && typeof bestPos.accuracy === 'number' && bestPos.accuracy <= maxAcceptableMeters) {
        finishSuccess(bestPos);
      } else if (bestPos) {
        finishReject({
          type: 'poor-accuracy',
          bestAccuracy: bestPos.accuracy,
          bestPosition: bestPos,
          message: `GPS accuracy (±${bestPos.accuracy} m) is too low for pedestrian navigation`,
        });
      } else {
        finishReject({ type: 'timeout', message: 'Location request timed out' });
      }
    }, timeoutMs);

    watchId = navigator.geolocation.watchPosition(
      (rawPos) => {
        const formatted = formatPosition(rawPos);
        if (
          !bestPos ||
          (typeof formatted.accuracy === 'number' &&
            (bestPos.accuracy === null || formatted.accuracy < bestPos.accuracy))
        ) {
          bestPos = formatted;
        }

        onProgress?.({
          accuracy: formatted.accuracy,
          bestAccuracy: bestPos.accuracy,
          accuracyLevel: formatted.accuracyLevel,
        });

        if (typeof formatted.accuracy === 'number' && formatted.accuracy <= targetAccuracyMeters) {
          finishSuccess(formatted);
        }
      },
      (err) => {
        const normalized = normalizeGeolocationError(err);
        if (normalized.type === 'permission-denied') {
          finishReject(normalized);
        } else if (!bestPos) {
          finishReject(normalized);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}

export function watchUserPosition({ onUpdate, onError, timeout = 20000, maximumAge = 3000 } = {}) {
  if (!isGeolocationSupported()) {
    onError?.({ type: 'unsupported', message: 'Geolocation API not supported' });
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onUpdate?.(formatPosition(pos));
    },
    (err) => {
      onError?.(normalizeGeolocationError(err));
    },
    {
      enableHighAccuracy: true,
      timeout,
      maximumAge,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}
