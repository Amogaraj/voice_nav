import { WavRecorder } from 'wavtools';

let recorderInstance = null;
let rafId = null;
let activeSessionToken = 0;

export function isMicrophoneCaptureSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    (typeof window.AudioContext !== 'undefined' || typeof window.webkitAudioContext !== 'undefined')
  );
}

/**
 * Query microphone permission state safely (returns 'granted' | 'denied' | 'prompt' | 'unknown').
 */
export async function queryMicrophonePermission() {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unknown';
  }
  try {
    const status = await navigator.permissions.query({ name: 'microphone' });
    return status?.state || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Downsample WavRecorder frequency bins (0..1) into an even number of bars for smooth wave visualization.
 */
export function downsampleFrequencyBars(values, barCount = 24) {
  if (!values || !values.length || barCount <= 0) {
    return Array(Math.max(0, barCount)).fill(0);
  }
  const bars = new Array(barCount);
  const step = values.length / barCount;
  for (let i = 0; i < barCount; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    let peak = 0;
    for (let j = start; j < end && j < values.length; j += 1) {
      if (values[j] > peak) peak = values[j];
    }
    bars[i] = Math.max(0, Math.min(1, Number.isFinite(peak) ? peak : 0));
  }
  return bars;
}

async function classifyMediaStreamFailure(err) {
  const errName = err?.name || '';
  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return 'permission-denied';
  }
  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return 'no-microphone';
  }
  if (errName === 'NotReadableError' || errName === 'TrackStartError' || errName === 'AbortError') {
    return 'microphone-in-use';
  }

  const perm = await queryMicrophonePermission();
  if (perm === 'denied') {
    return 'permission-denied';
  }

  try {
    if (navigator.mediaDevices?.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasMic = devices.some((d) => d.kind === 'audioinput');
      if (!hasMic) return 'no-microphone';
    }
  } catch {
    // Ignore enumerateDevices errors
  }

  if (perm === 'granted') {
    return 'microphone-in-use';
  }
  return 'permission-denied';
}

function stopAnimationLoop() {
  if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

export function getMicCaptureStatus() {
  if (!recorderInstance) return 'ended';
  try {
    return recorderInstance.getStatus();
  } catch {
    return 'ended';
  }
}

/**
 * Cleanly stop WavRecorder capture and release hardware microphone tracks.
 */
export async function stopMicCapture() {
  activeSessionToken += 1;
  stopAnimationLoop();

  const instance = recorderInstance;
  recorderInstance = null;
  if (!instance) return null;

  try {
    const status = instance.getStatus();
    if (status === 'recording' || status === 'paused') {
      return await instance.quit();
    }
  } catch {
    // Ensure underlying MediaStream tracks are stopped even if AudioWorklet export fails
    try {
      instance.stream?.getTracks?.().forEach((track) => track.stop());
    } catch {
      // Ignore track stop errors
    }
  }
  return null;
}

/**
 * Start real microphone capture using wavtools WavRecorder and emit live voice frequency bars.
 * Never reports recording until WavRecorder.getStatus() === 'recording'.
 */
export async function startMicCapture({
  onRequestingPermission,
  onRecordingStarted,
  onFrequencies,
  onError,
  barCount = 24,
} = {}) {
  if (!isMicrophoneCaptureSupported()) {
    onError?.({ type: 'unsupported', message: 'MediaDevices or AudioContext unavailable' });
    return false;
  }

  await stopMicCapture();
  const token = ++activeSessionToken;

  const permState = await queryMicrophonePermission();
  if (token !== activeSessionToken) return false;

  if (permState === 'denied') {
    onError?.({ type: 'permission-denied', message: 'Microphone permission denied' });
    return false;
  }

  onRequestingPermission?.(permState);

  const recorder = new WavRecorder({ sampleRate: 44100 });
  recorderInstance = recorder;

  try {
    await recorder.begin();
    if (token !== activeSessionToken) {
      await recorder.quit().catch(() => {});
      return false;
    }

    await recorder.record();
    if (token !== activeSessionToken) {
      await recorder.quit().catch(() => {});
      return false;
    }

    if (recorder.getStatus() !== 'recording') {
      throw new Error('Recorder did not enter recording state');
    }

    onRecordingStarted?.();

    const sampleLoop = () => {
      if (token !== activeSessionToken || !recorderInstance) return;
      if (recorderInstance.getStatus() !== 'recording') return;

      try {
        const freq = recorderInstance.getFrequencies('voice');
        const bars = downsampleFrequencyBars(freq?.values, barCount);
        onFrequencies?.(bars);
      } catch {
        // Ignore transient frequency read errors during teardown
      }

      rafId = requestAnimationFrame(sampleLoop);
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      rafId = requestAnimationFrame(sampleLoop);
    }

    return true;
  } catch (err) {
    await stopMicCapture();
    if (token === activeSessionToken) {
      const errorType = await classifyMediaStreamFailure(err);
      onError?.({ type: errorType, message: err?.message || 'Microphone capture failed' });
    }
    return false;
  }
}

/**
 * Standalone diagnostic helper to test microphone capture independently from speech recognition.
 */
export async function testMicrophoneCapture(durationMs = 800) {
  let maxLevel = 0;
  let captureError = null;

  const started = await startMicCapture({
    onFrequencies: (bars) => {
      for (const b of bars) {
        if (b > maxLevel) maxLevel = b;
      }
    },
    onError: (err) => {
      captureError = err;
    },
  });

  if (!started) {
    return { ok: false, error: captureError || { type: 'unknown' }, peakLevel: 0 };
  }

  await new Promise((resolve) => setTimeout(resolve, durationMs));
  await stopMicCapture();
  return { ok: true, peakLevel: maxLevel, error: null };
}
