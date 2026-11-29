import { LANGUAGE_MAP } from '../i18n/translations.js';
import { haversineDistance } from './navigationEngine.js';

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const PHOTON_BASE = 'https://photon.komoot.io';
const SEARCH_TIMEOUT_MS = 8000;

function fetchWithTimeout(url, options = {}) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return fetch(url, { ...options, signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) });
  }
  return fetch(url, options);
}

function buildShortName(item) {
  const addr = item.address || {};
  const primary =
    item.name ||
    addr.amenity ||
    addr.hospital ||
    addr.school ||
    addr.college ||
    addr.station ||
    addr.shop ||
    addr.road ||
    (item.display_name ? item.display_name.split(',')[0].trim() : 'Destination');

  const secondaryParts = [
    addr.road && addr.road !== primary ? addr.road : null,
    addr.suburb || addr.neighbourhood || addr.quarter || null,
    addr.city || addr.town || addr.village || addr.state_district || null,
  ].filter(Boolean);

  const uniqueSecondary = [...new Set(secondaryParts)].slice(0, 2);
  return uniqueSecondary.length ? `${primary}, ${uniqueSecondary.join(', ')}` : primary;
}

function normalizeSearchResult(item, originPosition) {
  const lat = parseFloat(item.lat);
  const lon = parseFloat(item.lon);
  const distanceMeters =
    originPosition && !Number.isNaN(lat) && !Number.isNaN(lon)
      ? Math.round(haversineDistance(originPosition.lat, originPosition.lon, lat, lon))
      : null;

  return {
    id: String(item.place_id),
    name: item.name || item.display_name?.split(',')[0]?.trim() || 'Destination',
    shortAddress: buildShortName(item),
    displayName: item.display_name || '',
    category: item.type || item.class || '',
    lat,
    lon,
    distanceMeters,
  };
}

function normalizePhotonFeature(feature, originPosition, idx) {
  const [lon, lat] = feature?.geometry?.coordinates || [];
  const p = feature?.properties || {};
  const primary = p.name || p.street || p.locality || p.city || 'Destination';
  const secondary = [p.street !== primary ? p.street : null, p.locality || p.district, p.city || p.state]
    .filter(Boolean);
  const shortAddress = secondary.length ? `${primary}, ${[...new Set(secondary)].slice(0, 2).join(', ')}` : primary;
  const distanceMeters =
    originPosition && typeof lat === 'number' && typeof lon === 'number'
      ? Math.round(haversineDistance(originPosition.lat, originPosition.lon, lat, lon))
      : null;

  return {
    id: `photon-${p.osm_id || idx}-${lat}-${lon}`,
    name: primary,
    shortAddress,
    displayName: shortAddress,
    category: p.osm_value || p.osm_key || '',
    lat,
    lon,
    distanceMeters,
  };
}

async function fetchNominatimSearch(query, { langCode, viewbox, bounded, countrycodes }) {
  const langConfig = LANGUAGE_MAP[langCode] || LANGUAGE_MAP.en;
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
    'accept-language': langConfig.nominatimLang,
  });

  if (viewbox) {
    params.set('viewbox', viewbox);
    if (bounded) {
      params.set('bounded', '1');
    }
  }
  if (countrycodes) {
    params.set('countrycodes', countrycodes);
  }

  const response = await fetchWithTimeout(`${NOMINATIM_BASE}/search?${params.toString()}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

async function fetchPhotonSearch(query, { originPosition }) {
  const params = new URLSearchParams({
    q: query,
    limit: '5',
  });
  if (originPosition && typeof originPosition.lat === 'number' && typeof originPosition.lon === 'number') {
    params.set('lat', String(originPosition.lat));
    params.set('lon', String(originPosition.lon));
  }

  const response = await fetchWithTimeout(`${PHOTON_BASE}/api/?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Photon HTTP ${response.status}`);
  }
  const data = await response.json();
  return Array.isArray(data?.features) ? data.features : [];
}

/**
 * Search real destinations via OpenStreetMap Nominatim (primary) with Photon OSM fallback.
 * Biases to a ~25km bounded area around the user's GPS first when available,
 * then falls back to an unbounded search if no nearby match exists.
 */
export async function searchDestinations(query, { lang = 'en', originPosition = null } = {}) {
  const trimmed = (query || '').trim();
  if (!trimmed) return [];

  let normalized = [];

  try {
    let rawResults = [];
    if (originPosition && typeof originPosition.lat === 'number' && typeof originPosition.lon === 'number') {
      const delta = 0.22;
      const left = (originPosition.lon - delta).toFixed(5);
      const right = (originPosition.lon + delta).toFixed(5);
      const top = (originPosition.lat + delta).toFixed(5);
      const bottom = (originPosition.lat - delta).toFixed(5);
      const viewbox = `${left},${top},${right},${bottom}`;

      rawResults = await fetchNominatimSearch(trimmed, {
        langCode: lang,
        viewbox,
        bounded: true,
      });

      if (rawResults.length === 0) {
        rawResults = await fetchNominatimSearch(trimmed, {
          langCode: lang,
          viewbox,
          bounded: false,
        });
      }
    } else {
      rawResults = await fetchNominatimSearch(trimmed, {
        langCode: lang,
        viewbox: null,
        bounded: false,
        countrycodes: 'in',
      });

      if (rawResults.length === 0) {
        rawResults = await fetchNominatimSearch(trimmed, {
          langCode: lang,
          viewbox: null,
          bounded: false,
        });
      }
    }

    normalized = rawResults
      .map((item) => normalizeSearchResult(item, originPosition))
      .filter((item) => !Number.isNaN(item.lat) && !Number.isNaN(item.lon));
  } catch {
    const features = await fetchPhotonSearch(trimmed, { originPosition });
    normalized = features
      .map((f, idx) => normalizePhotonFeature(f, originPosition, idx))
      .filter((item) => typeof item.lat === 'number' && typeof item.lon === 'number');
  }

  if (originPosition) {
    normalized.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
  }

  return normalized;
}

/**
 * Reverse geocode coordinates to a human-readable street/area description for "Where am I?".
 */
export async function reverseGeocode(lat, lon, lang = 'en') {
  const langConfig = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '18',
      'accept-language': langConfig.nominatimLang,
    });

    const response = await fetchWithTimeout(`${NOMINATIM_BASE}/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Reverse geocode HTTP ${response.status}`);
    }

    const data = await response.json();
    const addr = data?.address || {};
    const parts = [
      addr.road || addr.pedestrian || addr.footway || addr.path || addr.amenity,
      addr.suburb || addr.neighbourhood || addr.quarter || addr.village,
      addr.city || addr.town || addr.state_district,
    ].filter(Boolean);

    if (parts.length > 0) {
      return [...new Set(parts)].join(', ');
    }
    if (data?.display_name) return data.display_name;
  } catch {
    const response = await fetchWithTimeout(`${PHOTON_BASE}/reverse?lat=${lat}&lon=${lon}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Reverse geocode HTTP ${response.status}`);
    }
    const data = await response.json();
    const p = data?.features?.[0]?.properties;
    if (p) {
      const parts = [p.name || p.street, p.locality || p.district, p.city || p.state].filter(Boolean);
      if (parts.length > 0) return [...new Set(parts)].join(', ');
    }
  }
  return null;
}
