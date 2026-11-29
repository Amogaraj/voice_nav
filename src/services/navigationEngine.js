import { TRANSLATIONS } from '../i18n/translations.js';

const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in meters between two lat/lon points.
 */
export function haversineDistance(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Approximate minimum distance in meters from a point [lat, lon] to a polyline of [lat, lon] pairs.
 */
export function distanceToPolylineMeters(lat, lon, polylineCoords) {
  if (!polylineCoords || polylineCoords.length === 0) return Infinity;
  if (polylineCoords.length === 1) {
    return haversineDistance(lat, lon, polylineCoords[0][0], polylineCoords[0][1]);
  }

  const refLatRad = toRadians(lat);
  const metersPerDegLat = 111320;
  const metersPerDegLon = 111320 * Math.cos(refLatRad);

  let minDist = Infinity;
  for (let i = 0; i < polylineCoords.length - 1; i += 1) {
    const [aLat, aLon] = polylineCoords[i];
    const [bLat, bLon] = polylineCoords[i + 1];

    const ax = (aLon - lon) * metersPerDegLon;
    const ay = (aLat - lat) * metersPerDegLat;
    const bx = (bLon - lon) * metersPerDegLon;
    const by = (bLat - lat) * metersPerDegLat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
    }

    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const dist = Math.hypot(projX, projY);
    if (dist < minDist) {
      minDist = dist;
    }
  }

  return minDist;
}

export function formatDistance(meters, lang = 'en') {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '';
  if (meters < 1000) {
    const rounded = meters < 20 ? Math.max(1, Math.round(meters)) : Math.round(meters / 5) * 5;
    return `${rounded} ${t.metersUnit}`;
  }
  const km = (meters / 1000).toFixed(1);
  return `${km} ${t.kmUnit}`;
}

export function formatDuration(seconds, lang = 'en') {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  if (typeof seconds !== 'number' || Number.isNaN(seconds)) return '';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins === 1) return t.oneMinUnit;
  return `${mins} ${t.minUnit}`;
}

/**
 * Convert normalized maneuver type & modifier into a natural localized walking instruction.
 */
export function formatStepInstruction(step, lang = 'en') {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = t.directions;
  if (!step) return '';

  const road = step.roadName ? step.roadName.trim() : '';
  const type = (step.maneuverType || '').toLowerCase();
  const mod = (step.maneuverModifier || '').toLowerCase();

  if (type === 'depart') return d.depart(road);
  if (type === 'arrive') return d.arrive(road);
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout') {
    return d.roundabout(road);
  }

  if (mod === 'uturn') return d.uturn(road);
  if (mod === 'sharp left') return d.sharpLeft(road);
  if (mod === 'sharp right') return d.sharpRight(road);
  if (mod === 'slight left') return d.slightLeft(road);
  if (mod === 'slight right') return d.slightRight(road);
  if (mod === 'left') return d.turnLeft(road);
  if (mod === 'right') return d.turnRight(road);
  if (mod === 'straight') return d.straight(road);

  if (step.rawInstruction) return step.rawInstruction;
  return d.straight(road);
}

const OPTION_WORDS = new Map([
  ['1', 1],
  ['one', 1],
  ['first', 1],
  ['option 1', 1],
  ['option one', 1],
  ['number 1', 1],
  ['number one', 1],
  ['ஒன்று', 1],
  ['முதல்', 1],
  ['एक', 1],
  ['पहला', 1],
  ['ഒന്ന്', 1],
  ['ആദ്യത്തെ', 1],

  ['2', 2],
  ['two', 2],
  ['to', 2],
  ['too', 2],
  ['second', 2],
  ['option 2', 2],
  ['option two', 2],
  ['number 2', 2],
  ['இரண்டு', 2],
  ['दो', 2],
  ['दूसरा', 2],
  ['രണ്ട്', 2],

  ['3', 3],
  ['three', 3],
  ['third', 3],
  ['option 3', 3],
  ['option three', 3],
  ['number 3', 3],
  ['மூன்று', 3],
  ['तीन', 3],
  ['तीसरा', 3],
  ['മൂന്ന്', 3],

  ['4', 4],
  ['four', 4],
  ['fourth', 4],
  ['option 4', 4],
  ['நான்கு', 4],
  ['चार', 4],
  ['നാല്', 4],

  ['5', 5],
  ['five', 5],
  ['fifth', 5],
  ['option 5', 5],
  ['ஐந்து', 5],
  ['पांच', 5],
  ['पाँच', 5],
  ['അഞ്ച്', 5],
]);

export function parseConfirmationIntent(transcript) {
  const text = (transcript || '').trim().toLowerCase();
  if (!text) return null;

  const yesWords = [
    'yes',
    'yeah',
    'yep',
    'correct',
    'confirm',
    'ok',
    'okay',
    'sure',
    'search',
    'start',
    'ஆம்',
    'சரி',
    'ஆமாம்',
    'हाँ',
    'हां',
    'सही',
    'ठीक',
    'അതെ',
    'ശരി',
  ];

  const noWords = [
    'no',
    'nope',
    'wrong',
    'cancel',
    'repeat',
    'again',
    'retry',
    'back',
    'இல்லை',
    'வேண்டாம்',
    'தவறு',
    'नहीं',
    'ना',
    'गलत',
    'दोबारा',
    'അല്ല',
    'വേണ്ട',
    'തെറ്റ്',
  ];

  if (yesWords.some((w) => text === w || text.includes(w))) {
    return 'YES';
  }
  if (noWords.some((w) => text === w || text.includes(w))) {
    return 'NO';
  }
  return null;
}

export function parseOptionSelection(transcript, maxOptions = 5) {
  const text = (transcript || '').trim().toLowerCase();
  if (!text) return null;

  if (OPTION_WORDS.has(text)) {
    const num = OPTION_WORDS.get(text);
    return num <= maxOptions ? num : null;
  }

  for (const [phrase, num] of OPTION_WORDS.entries()) {
    if (phrase.length > 2 && text.includes(phrase)) {
      return num <= maxOptions ? num : null;
    }
  }

  const digitMatch = text.match(/\b([1-5])\b/);
  if (digitMatch) {
    const num = Number(digitMatch[1]);
    return num <= maxOptions ? num : null;
  }

  return null;
}

export const VOICE_STATES = {
  IDLE: 'idle',
  LISTENING: 'listening',
  PROCESSING: 'processing',
  ERROR: 'error',
};

export const NAVIGATION_STATES = {
  NOT_STARTED: 'not-started',
  CALCULATING: 'calculating',
  GPS_INSUFFICIENT: 'gps-insufficient',
  ROUTE_READY: 'route-ready',
  ACTIVE: 'active',
  PAUSED: 'paused',
  ERROR: 'error',
  ARRIVED: 'arrived',
  STOPPED: 'stopped',
};

/**
 * Pure navigation state transition helper.
 * Guarantees navigation only enters PAUSED on explicit user pause intent,
 * and never from voice/mic lifecycle events or GPS glitches.
 */
export function transitionNavigationState(currentState, eventType) {
  switch (eventType) {
    case 'CALCULATE_START':
      return NAVIGATION_STATES.CALCULATING;
    case 'GPS_INSUFFICIENT':
      return NAVIGATION_STATES.GPS_INSUFFICIENT;
    case 'ROUTE_ERROR':
      return NAVIGATION_STATES.ERROR;
    case 'ROUTE_READY':
      return NAVIGATION_STATES.ACTIVE;
    case 'USER_PAUSE':
      return currentState === NAVIGATION_STATES.ACTIVE
        ? NAVIGATION_STATES.PAUSED
        : currentState;
    case 'USER_RESUME':
      return currentState === NAVIGATION_STATES.PAUSED
        ? NAVIGATION_STATES.ACTIVE
        : currentState;
    case 'ARRIVED':
      return NAVIGATION_STATES.ARRIVED;
    case 'USER_STOP':
      return NAVIGATION_STATES.STOPPED;
    case 'RESET':
      return NAVIGATION_STATES.NOT_STARTED;
    default:
      return currentState;
  }
}

export const NAV_COMMANDS = {
  START_NAVIGATION: 'START_NAVIGATION',
  FIND_DESTINATION: 'FIND_DESTINATION',
  WHERE_AM_I: 'WHERE_AM_I',
  REPEAT_DIRECTION: 'REPEAT_DIRECTION',
  NEXT_TURN: 'NEXT_TURN',
  DISTANCE_REMAINING: 'DISTANCE_REMAINING',
  PAUSE_NAVIGATION: 'PAUSE_NAVIGATION',
  CONTINUE_NAVIGATION: 'CONTINUE_NAVIGATION',
  STOP_NAVIGATION: 'STOP_NAVIGATION',
  HELP: 'HELP',
};

/**
 * Parse spoken navigation commands across English, Tamil, Hindi, and Malayalam.
 */
export function parseNavigationCommand(transcript) {
  const text = (transcript || '').trim().toLowerCase();
  if (!text) return null;

  const patterns = [
    {
      command: NAV_COMMANDS.HELP,
      phrases: [
        'help',
        'what can i say',
        'commands',
        'how to use',
        'உதவி',
        'मदद',
        'सहायता',
        'സഹായം',
      ],
    },
    {
      command: NAV_COMMANDS.START_NAVIGATION,
      phrases: [
        'start navigation',
        'begin navigation',
        'navigate',
        'வழிகாட்டுதலைத் தொடங்கு',
        'नेविगेशन शुरू करें',
        'നാവിഗേഷൻ തുടങ്ങുക',
      ],
    },
    {
      command: NAV_COMMANDS.FIND_DESTINATION,
      phrases: [
        'find destination',
        'search destination',
        'search place',
        'find place',
        'இலக்கைத் தேடு',
        'गंतव्य खोजें',
        'ലക്ഷ്യസ്ഥാനം കണ്ടെത്തുക',
      ],
    },
    {
      command: NAV_COMMANDS.STOP_NAVIGATION,
      phrases: [
        'stop navigation',
        'cancel navigation',
        'end navigation',
        'stop walking',
        'stop',
        'cancel',
        'quit',
        'exit',
        'நிறுத்து',
        'வழிகாட்டுதல் நிறுத்து',
        'नेविगेशन रोकें',
        'रोकें',
        'रोको',
        'बंद करो',
        'നാവിഗേഷൻ നിർത്തുക',
        'നിർത്തുക',
      ],
    },
    {
      command: NAV_COMMANDS.PAUSE_NAVIGATION,
      phrases: [
        'pause navigation',
        'pause walking',
        'pause route',
        'pause',
        'hold navigation',
        'இடைநிறுத்து',
        'नेविगेशन रोक कर रखें',
        'താൽക്കാലികമായി നിർത്തുക',
      ],
    },
    {
      command: NAV_COMMANDS.CONTINUE_NAVIGATION,
      phrases: [
        'continue navigation',
        'resume navigation',
        'continue walking',
        'continue',
        'resume',
        'keep going',
        'தொடர்',
        'வழிகாட்டுதலைத் தொடர்',
        'जारी रखें',
        'आगे बढ़ें',
        'തുടരുക',
      ],
    },
    {
      command: NAV_COMMANDS.WHERE_AM_I,
      phrases: [
        'where am i',
        'my location',
        'current location',
        'where are we',
        'which street',
        'நான் எங்கே',
        'எங்கே இருக்கிறேன்',
        'मैं कहाँ हूँ',
        'मैं कहां हूं',
        'मेरा स्थान',
        'ഞാൻ എവിടെ',
        'എവിടെയാണ്',
      ],
    },
    {
      command: NAV_COMMANDS.REPEAT_DIRECTION,
      phrases: [
        'repeat direction',
        'repeat',
        'say again',
        'say that again',
        'again',
        'மீண்டும் கூறு',
        'மீண்டும்',
        'दोहराएं',
        'फिर से बोलो',
        'फिर से कहो',
        'ആവർത്തിക്കുക',
        'വീണ്ടും പറയുക',
      ],
    },
    {
      command: NAV_COMMANDS.NEXT_TURN,
      phrases: [
        'how far is the next turn',
        'distance to the next turn',
        'distance to next turn',
        'what is the next turn',
        'next turn',
        'next step',
        'next direction',
        'which turn',
        'அடுத்த திருப்பம்',
        'अगला मोड़',
        'अगला कदम',
        'അടുത്ത തിരിവ്',
      ],
    },
    {
      command: NAV_COMMANDS.DISTANCE_REMAINING,
      phrases: [
        'how far is my destination',
        'how far',
        'remaining distance',
        'distance left',
        'distance',
        'how long',
        'எவ்வளவு தூரம்',
        'தூரம்',
        'कितनी दूर',
        'कितना दूर',
        'दूरी',
        'എത്ര ദൂരം',
        'ദൂരം',
      ],
    },
  ];

  for (const group of patterns) {
    if (group.phrases.some((p) => text.includes(p))) {
      return group.command;
    }
  }

  return null;
}

export const NAV_THRESHOLDS = {
  ARRIVAL_RADIUS_METERS: 18,
  APPROACHING_RADIUS_METERS: 38,
  STEP_ADVANCE_RADIUS_METERS: 20,
  OFF_ROUTE_RADIUS_METERS: 60,
  WALKING_SPEED_MPS: 1.25,
};

/**
 * Strip natural spoken phrases like "Take me to ..." or "Navigate to ..."
 * to isolate the clean destination search query.
 */
export function extractDestinationQuery(transcript) {
  let text = (transcript || '').trim();
  if (!text) return '';

  const prefixPatterns = [
    /^(?:please\s+)?(?:take\s+me\s+to|navigate\s+to|go\s+to|walk\s+to|directions?\s+to|route\s+to|find\s+(?:me\s+)?|search\s+(?:for\s+)?|i\s+want\s+to\s+go\s+to|i\s+need\s+to\s+go\s+to)\s+/i,
    /^(?:the\s+nearest|nearest)\s+/i,
  ];

  for (const regex of prefixPatterns) {
    text = text.replace(regex, '').trim();
  }
  return text.replace(/[.?!]+$/, '').trim() || transcript.trim();
}

/**
 * Strip natural spoken origin prefixes like "From Ukkadam..." or "I am at..."
 */
export function extractStartLocationQuery(transcript) {
  let text = (transcript || '').trim();
  if (!text) return '';

  const prefixPatterns = [
    /^(?:please\s+)?(?:i\s+am\s+(?:currently\s+)?(?:at|in|near)|i'm\s+(?:currently\s+)?(?:at|in|near)|my\s+(?:current\s+)?(?:starting\s+)?(?:location|place)\s+is|starting\s+(?:from|at)|start\s+(?:from|at)|from|near|at)\s+/i,
  ];

  for (const regex of prefixPatterns) {
    text = text.replace(regex, '').trim();
  }
  return text.replace(/[.?!]+$/, '').trim() || transcript.trim();
}

/**
 * Parse a spoken language name during first-time setup.
 */
export function parseLanguageSelection(transcript) {
  const text = (transcript || '').trim().toLowerCase();
  if (!text) return null;
  if (text.includes('english') || text.includes('ஆங்கிலம்') || text.includes('अंग्रेजी') || text.includes('ഇംഗ്ലീഷ്')) {
    return 'en';
  }
  if (text.includes('tamil') || text.includes('தமிழ்') || text.includes('तमिल') || text.includes('തമിഴ്')) {
    return 'ta';
  }
  if (text.includes('hindi') || text.includes('हिंदी') || text.includes('हिन्दी') || text.includes('இந்தி') || text.includes('ഹിന്ദി')) {
    return 'hi';
  }
  if (text.includes('malayalam') || text.includes('മലയാളം') || text.includes('मलयालम') || text.includes('மலையாளம்')) {
    return 'ml';
  }
  return null;
}

/**
 * Evaluate live GPS coordinates against active walking route steps.
 */
export function evaluateNavigationProgress({
  position,
  route,
  currentStepIndex,
  destination,
}) {
  if (!position || !route || !destination) {
    return null;
  }

  const distToDestination = haversineDistance(
    position.lat,
    position.lon,
    destination.lat,
    destination.lon
  );

  if (distToDestination <= NAV_THRESHOLDS.ARRIVAL_RADIUS_METERS) {
    return {
      arrived: true,
      nextStepIndex: Math.max(0, route.steps.length - 1),
      stepChanged: false,
      offRoute: false,
      distanceToDestination: distToDestination,
      remainingDistanceMeters: 0,
      remainingDurationSeconds: 0,
      distanceToNextStep: 0,
    };
  }

  const steps = route.steps || [];
  let updatedStepIndex = Math.min(currentStepIndex, Math.max(0, steps.length - 1));
  let stepChanged = false;

  // Check if user has reached the next maneuver point(s)
  while (updatedStepIndex < steps.length - 1) {
    const nextStep = steps[updatedStepIndex + 1];
    if (!nextStep?.location) break;
    const distToNextManeuver = haversineDistance(
      position.lat,
      position.lon,
      nextStep.location[0],
      nextStep.location[1]
    );
    if (distToNextManeuver <= NAV_THRESHOLDS.STEP_ADVANCE_RADIUS_METERS) {
      updatedStepIndex += 1;
      stepChanged = true;
    } else {
      break;
    }
  }

  // Distance to upcoming maneuver
  let distanceToNextStep = distToDestination;
  if (updatedStepIndex < steps.length - 1 && steps[updatedStepIndex + 1]?.location) {
    const nextLoc = steps[updatedStepIndex + 1].location;
    distanceToNextStep = haversineDistance(position.lat, position.lon, nextLoc[0], nextLoc[1]);
  }

  // Remaining route distance estimate: distance to next maneuver + sum of remaining steps
  let remainingDistanceMeters = distanceToNextStep;
  for (let i = updatedStepIndex + 1; i < steps.length; i += 1) {
    remainingDistanceMeters += steps[i].distanceMeters || 0;
  }
  // Keep realistic lower bound of straight-line distance
  remainingDistanceMeters = Math.max(distToDestination, remainingDistanceMeters);

  const remainingDurationSeconds = Math.round(
    remainingDistanceMeters / NAV_THRESHOLDS.WALKING_SPEED_MPS
  );

  // Off-route check against full route polyline
  const deviationMeters = distanceToPolylineMeters(
    position.lat,
    position.lon,
    route.coordinates
  );
  const offRoute = deviationMeters > NAV_THRESHOLDS.OFF_ROUTE_RADIUS_METERS;

  return {
    arrived: false,
    approaching: distToDestination <= NAV_THRESHOLDS.APPROACHING_RADIUS_METERS,
    nextStepIndex: updatedStepIndex,
    stepChanged,
    offRoute,
    deviationMeters,
    distanceToDestination: distToDestination,
    remainingDistanceMeters,
    remainingDurationSeconds,
    distanceToNextStep,
  };
}
