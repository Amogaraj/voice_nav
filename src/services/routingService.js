const OSRM_FOOT_BASE = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';
const VALHALLA_URL = 'https://valhalla1.openstreetmap.de/route';
const ROUTE_TIMEOUT_MS = 10000;

function fetchWithTimeout(url, options = {}, timeoutMs = ROUTE_TIMEOUT_MS) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  }
  return fetch(url, options);
}

/**
 * Decode Valhalla's 6-digit precision encoded polyline into [[lat, lon], ...].
 */
export function decodePolyline6(encoded) {
  const coordinates = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;

    coordinates.push([lat / 1e6, lon / 1e6]);
  }

  return coordinates;
}

function normalizeOsrmRoute(route) {
  const coordinates = (route.geometry?.coordinates || []).map(([lon, lat]) => [lat, lon]);
  const leg = route.legs?.[0];
  const rawSteps = leg?.steps || [];

  const steps = rawSteps.map((step, index) => {
    const [lon, lat] = step.maneuver?.location || [0, 0];
    return {
      index,
      maneuverType: step.maneuver?.type || 'continue',
      maneuverModifier: step.maneuver?.modifier || '',
      roadName: step.name || '',
      distanceMeters: Math.round(step.distance || 0),
      durationSeconds: Math.round(step.duration || 0),
      location: [lat, lon],
      rawInstruction: '',
    };
  });

  return {
    provider: 'OSRM Pedestrian',
    totalDistanceMeters: Math.round(route.distance || 0),
    totalDurationSeconds: Math.round(route.duration || 0),
    coordinates,
    steps,
  };
}

function mapValhallaManeuver(type) {
  switch (type) {
    case 1:
    case 2:
    case 3:
      return { maneuverType: 'depart', maneuverModifier: '' };
    case 4:
    case 5:
    case 6:
      return { maneuverType: 'arrive', maneuverModifier: '' };
    case 9:
      return { maneuverType: 'turn', maneuverModifier: 'slight right' };
    case 10:
      return { maneuverType: 'turn', maneuverModifier: 'right' };
    case 11:
      return { maneuverType: 'turn', maneuverModifier: 'sharp right' };
    case 12:
    case 13:
      return { maneuverType: 'turn', maneuverModifier: 'uturn' };
    case 14:
      return { maneuverType: 'turn', maneuverModifier: 'sharp left' };
    case 15:
      return { maneuverType: 'turn', maneuverModifier: 'left' };
    case 16:
      return { maneuverType: 'turn', maneuverModifier: 'slight left' };
    case 26:
    case 27:
      return { maneuverType: 'roundabout', maneuverModifier: '' };
    default:
      return { maneuverType: 'continue', maneuverModifier: 'straight' };
  }
}

function normalizeValhallaRoute(trip) {
  const leg = trip.legs?.[0];
  const coordinates = leg?.shape ? decodePolyline6(leg.shape) : [];
  const rawManeuvers = leg?.maneuvers || [];

  const steps = rawManeuvers.map((m, index) => {
    const mapped = mapValhallaManeuver(m.type);
    const shapeIdx = Math.min(m.begin_shape_index ?? 0, Math.max(0, coordinates.length - 1));
    const location = coordinates[shapeIdx] || [trip.locations?.[0]?.lat || 0, trip.locations?.[0]?.lon || 0];
    return {
      index,
      maneuverType: mapped.maneuverType,
      maneuverModifier: mapped.maneuverModifier,
      roadName: m.street_names?.[0] || '',
      distanceMeters: Math.round((m.length || 0) * 1000),
      durationSeconds: Math.round(m.time || 0),
      location,
      rawInstruction: m.instruction || '',
    };
  });

  return {
    provider: 'Valhalla Pedestrian',
    totalDistanceMeters: Math.round((trip.summary?.length || 0) * 1000),
    totalDurationSeconds: Math.round(trip.summary?.time || 0),
    coordinates,
    steps,
  };
}

async function fetchOsrmPedestrianRoutes(origin, destination) {
  const url = `${OSRM_FOOT_BASE}/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson&alternatives=true&steps=true`;
  const response = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`OSRM HTTP ${response.status}`);
  }
  const data = await response.json();
  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(data.message || 'No pedestrian route returned by OSRM');
  }
  return data.routes.map(normalizeOsrmRoute);
}

async function fetchValhallaPedestrianRoutes(origin, destination) {
  const payload = {
    locations: [
      { lat: origin.lat, lon: origin.lon },
      { lat: destination.lat, lon: destination.lon },
    ],
    costing: 'pedestrian',
    alternates: 2,
    directions_options: { units: 'kilometers' },
  };

  const response = await fetchWithTimeout(VALHALLA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Valhalla HTTP ${response.status}`);
  }
  const data = await response.json();
  const trips = [data.trip, ...(data.alternates || []).map((a) => a.trip)].filter(
    (trip) => trip?.legs?.length
  );
  if (!trips.length) {
    throw new Error('No pedestrian route returned by Valhalla');
  }
  return trips.map(normalizeValhallaRoute);
}

/**
 * Select the shortest valid pedestrian route among candidate alternatives.
 */
export function selectShortestWalkingRoute(candidates) {
  const valid = (candidates || []).filter(
    (route) =>
      route &&
      Array.isArray(route.coordinates) &&
      route.coordinates.length >= 2 &&
      Array.isArray(route.steps) &&
      route.steps.length > 0 &&
      typeof route.totalDistanceMeters === 'number' &&
      Number.isFinite(route.totalDistanceMeters) &&
      route.totalDistanceMeters >= 0
  );

  if (!valid.length) return null;

  return valid.reduce((best, curr) => {
    if (curr.totalDistanceMeters < best.totalDistanceMeters) return curr;
    if (
      curr.totalDistanceMeters === best.totalDistanceMeters &&
      curr.totalDurationSeconds < best.totalDurationSeconds
    ) {
      return curr;
    }
    return best;
  });
}

/**
 * Generate the shortest practical real pedestrian walking route from origin to destination.
 * Queries both Valhalla Pedestrian and FOSSGIS OSRM Foot (with alternatives) in parallel
 * and selects the shortest valid pedestrian path without detours or driving routes.
 */
export async function generateWalkingRoute(origin, destination) {
  if (
    !origin ||
    !destination ||
    typeof origin.lat !== 'number' ||
    typeof origin.lon !== 'number' ||
    typeof destination.lat !== 'number' ||
    typeof destination.lon !== 'number'
  ) {
    throw new Error('Valid origin and destination coordinates are required.');
  }

  const [valhallaResult, osrmResult] = await Promise.allSettled([
    fetchValhallaPedestrianRoutes(origin, destination),
    fetchOsrmPedestrianRoutes(origin, destination),
  ]);

  const candidates = [];
  const errors = [];

  if (valhallaResult.status === 'fulfilled') {
    candidates.push(...valhallaResult.value);
  } else {
    errors.push(valhallaResult.reason?.message || 'Valhalla unavailable');
  }

  if (osrmResult.status === 'fulfilled') {
    candidates.push(...osrmResult.value);
  } else {
    errors.push(osrmResult.reason?.message || 'OSRM unavailable');
  }

  const shortest = selectShortestWalkingRoute(candidates);
  if (!shortest) {
    throw new Error(`Pedestrian routing unavailable (${errors.join('; ') || 'No walking path found'})`);
  }

  return shortest;
}
