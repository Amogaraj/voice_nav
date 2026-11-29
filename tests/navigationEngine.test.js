import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateNavigationProgress,
  extractDestinationQuery,
  extractStartLocationQuery,
  formatDistance,
  formatDuration,
  formatStepInstruction,
  haversineDistance,
  NAV_COMMANDS,
  NAVIGATION_STATES,
  parseConfirmationIntent,
  parseLanguageSelection,
  parseNavigationCommand,
  parseOptionSelection,
  transitionNavigationState,
} from '../src/services/navigationEngine.js';
import { decodePolyline6, selectShortestWalkingRoute } from '../src/services/routingService.js';

test('haversineDistance computes realistic distance between two coordinates', () => {
  // ~111.19 meters per 0.001 degree latitude
  const dist = haversineDistance(13.0, 80.2, 13.001, 80.2);
  assert.ok(dist > 105 && dist < 118, `Expected ~111m, got ${dist}`);
});

test('parseNavigationCommand recognizes all required English commands', () => {
  assert.equal(parseNavigationCommand('Start navigation.'), NAV_COMMANDS.START_NAVIGATION);
  assert.equal(parseNavigationCommand('Find destination.'), NAV_COMMANDS.FIND_DESTINATION);
  assert.equal(parseNavigationCommand('Where am I?'), NAV_COMMANDS.WHERE_AM_I);
  assert.equal(parseNavigationCommand('Repeat direction.'), NAV_COMMANDS.REPEAT_DIRECTION);
  assert.equal(parseNavigationCommand('How far is the next turn?'), NAV_COMMANDS.NEXT_TURN);
  assert.equal(parseNavigationCommand('What is the next turn?'), NAV_COMMANDS.NEXT_TURN);
  assert.equal(parseNavigationCommand('How far is my destination?'), NAV_COMMANDS.DISTANCE_REMAINING);
  assert.equal(parseNavigationCommand('Continue navigation.'), NAV_COMMANDS.CONTINUE_NAVIGATION);
  assert.equal(parseNavigationCommand('Pause navigation.'), NAV_COMMANDS.PAUSE_NAVIGATION);
  assert.equal(parseNavigationCommand('Stop navigation.'), NAV_COMMANDS.STOP_NAVIGATION);
  assert.equal(parseNavigationCommand('Help.'), NAV_COMMANDS.HELP);
});

test('parseNavigationCommand recognizes Tamil, Hindi, and Malayalam commands', () => {
  assert.equal(parseNavigationCommand('நான் எங்கே இருக்கிறேன்'), NAV_COMMANDS.WHERE_AM_I);
  assert.equal(parseNavigationCommand('मैं कहाँ हूँ'), NAV_COMMANDS.WHERE_AM_I);
  assert.equal(parseNavigationCommand('ഞാൻ എവിടെയാണ്'), NAV_COMMANDS.WHERE_AM_I);
  assert.equal(parseNavigationCommand('नेविगेशन रोकें'), NAV_COMMANDS.STOP_NAVIGATION);
  assert.equal(parseNavigationCommand('അടുത്ത തിരിവ്'), NAV_COMMANDS.NEXT_TURN);
  assert.equal(parseNavigationCommand('உதவி'), NAV_COMMANDS.HELP);
  assert.equal(parseNavigationCommand('मदद'), NAV_COMMANDS.HELP);
  assert.equal(parseNavigationCommand('സഹായം'), NAV_COMMANDS.HELP);
});

test('parseConfirmationIntent handles yes/no across languages', () => {
  assert.equal(parseConfirmationIntent('Yes please'), 'YES');
  assert.equal(parseConfirmationIntent('ஆம்'), 'YES');
  assert.equal(parseConfirmationIntent('हाँ'), 'YES');
  assert.equal(parseConfirmationIntent('അതെ'), 'YES');
  assert.equal(parseConfirmationIntent('No, repeat'), 'NO');
  assert.equal(parseConfirmationIntent('இல்லை'), 'NO');
  assert.equal(parseConfirmationIntent('Central Railway Station'), null);
});

test('parseOptionSelection extracts option numbers 1..5', () => {
  assert.equal(parseOptionSelection('Option 2', 5), 2);
  assert.equal(parseOptionSelection('first', 3), 1);
  assert.equal(parseOptionSelection('மூன்று', 4), 3);
  assert.equal(parseOptionSelection('Option 5', 3), null);
});

test('formatDistance and formatDuration localize cleanly', () => {
  assert.equal(formatDistance(420, 'en'), '420 meters');
  assert.equal(formatDistance(1500, 'en'), '1.5 kilometers');
  assert.equal(formatDuration(180, 'en'), '3 minutes');
  assert.equal(formatDuration(40, 'ta'), '1 நிமிடம்');
});

test('formatStepInstruction formats maneuvers in multiple languages', () => {
  const step = { maneuverType: 'turn', maneuverModifier: 'left', roadName: 'Anna Salai' };
  assert.equal(formatStepInstruction(step, 'en'), 'Turn left onto Anna Salai');
  assert.ok(formatStepInstruction(step, 'ta').includes('Anna Salai'));
  assert.ok(formatStepInstruction(step, 'hi').includes('Anna Salai'));
  assert.ok(formatStepInstruction(step, 'ml').includes('Anna Salai'));
});

test('evaluateNavigationProgress advances steps, detects off-route, and detects arrival', () => {
  const route = {
    coordinates: [
      [13.0, 80.2],
      [13.001, 80.2],
      [13.001, 80.201],
    ],
    steps: [
      { index: 0, location: [13.0, 80.2], distanceMeters: 111 },
      { index: 1, location: [13.001, 80.2], distanceMeters: 108 },
      { index: 2, location: [13.001, 80.201], distanceMeters: 0 },
    ],
  };
  const destination = { lat: 13.001, lon: 80.201 };

  // At step 1 location -> should advance from step 0 to step 1
  const stepProgress = evaluateNavigationProgress({
    position: { lat: 13.001, lon: 80.2 },
    route,
    currentStepIndex: 0,
    destination,
  });
  assert.equal(stepProgress.arrived, false);
  assert.equal(stepProgress.stepChanged, true);
  assert.equal(stepProgress.nextStepIndex, 1);

  // Far off-route (> 60m)
  const offRouteProgress = evaluateNavigationProgress({
    position: { lat: 13.0, lon: 80.202 },
    route,
    currentStepIndex: 0,
    destination,
  });
  assert.equal(offRouteProgress.offRoute, true);

  // At destination -> arrived
  const arrivedProgress = evaluateNavigationProgress({
    position: { lat: 13.00101, lon: 80.20101 },
    route,
    currentStepIndex: 1,
    destination,
  });
  assert.equal(arrivedProgress.arrived, true);

  // Within 38m of destination -> approaching
  const approachingProgress = evaluateNavigationProgress({
    position: { lat: 13.001, lon: 80.20075 },
    route,
    currentStepIndex: 1,
    destination,
  });
  assert.equal(approachingProgress.arrived, false);
  assert.equal(approachingProgress.approaching, true);
});

test('extractDestinationQuery strips spoken navigation prefixes cleanly', () => {
  assert.equal(
    extractDestinationQuery('Take me to Coimbatore Railway Station.'),
    'Coimbatore Railway Station'
  );
  assert.equal(extractDestinationQuery('Navigate to Apollo Hospital'), 'Apollo Hospital');
  assert.equal(extractDestinationQuery('Central Bus Stand'), 'Central Bus Stand');
});

test('parseLanguageSelection recognizes English, Tamil, Hindi, and Malayalam', () => {
  assert.equal(parseLanguageSelection('English please'), 'en');
  assert.equal(parseLanguageSelection('தமிழ்'), 'ta');
  assert.equal(parseLanguageSelection('Hindi'), 'hi');
  assert.equal(parseLanguageSelection('മലയാളം'), 'ml');
  assert.equal(parseLanguageSelection('unknown'), null);
});

test('transitionNavigationState only pauses on explicit USER_PAUSE and never on mic/speech/GPS events', () => {
  let state = NAVIGATION_STATES.NOT_STARTED;
  state = transitionNavigationState(state, 'CALCULATE_START');
  assert.equal(state, NAVIGATION_STATES.CALCULATING);

  state = transitionNavigationState(state, 'ROUTE_READY');
  assert.equal(state, NAVIGATION_STATES.ACTIVE);

  // Simulated non-pause events (mic stop, speech end, recognition error, GPS warning) must NOT pause
  for (const nonPauseEvent of ['MIC_STOPPED', 'SPEECH_ENDED', 'SPEECH_ERROR', 'GPS_UNRELIABLE']) {
    state = transitionNavigationState(state, nonPauseEvent);
    assert.equal(state, NAVIGATION_STATES.ACTIVE);
  }

  // Only explicit user pause enters PAUSED
  state = transitionNavigationState(state, 'USER_PAUSE');
  assert.equal(state, NAVIGATION_STATES.PAUSED);

  // Explicit user resume returns to ACTIVE
  state = transitionNavigationState(state, 'USER_RESUME');
  assert.equal(state, NAVIGATION_STATES.ACTIVE);

  // Arrival transitions to ARRIVED, not PAUSED
  state = transitionNavigationState(state, 'ARRIVED');
  assert.equal(state, NAVIGATION_STATES.ARRIVED);

  // Stop transitions to STOPPED
  state = transitionNavigationState(NAVIGATION_STATES.ACTIVE, 'USER_STOP');
  assert.equal(state, NAVIGATION_STATES.STOPPED);
});

test('decodePolyline6 decodes Valhalla precision-6 shape accurately', () => {
  const pts = decodePolyline6('ogvvWsd__sC');
  assert.equal(pts.length, 1);
  assert.ok(Math.abs(pts[0][0] - 12.9716) < 0.01);
  assert.ok(Math.abs(pts[0][1] - 77.5946) < 0.01);
});

test('extractStartLocationQuery strips spoken starting-location prefixes cleanly', () => {
  assert.equal(
    extractStartLocationQuery('From Ukkadam Bus Stand, Coimbatore.'),
    'Ukkadam Bus Stand, Coimbatore'
  );
  assert.equal(extractStartLocationQuery('I am at Gandhipuram'), 'Gandhipuram');
  assert.equal(
    extractStartLocationQuery('Starting from RS Puram'),
    'RS Puram'
  );
});

test('selectShortestWalkingRoute picks shortest valid pedestrian route and rejects invalid routes', () => {
  const detour = {
    provider: 'OSRM Pedestrian',
    totalDistanceMeters: 5834,
    totalDurationSeconds: 4669,
    coordinates: [[10.98, 76.96], [11.01, 76.97]],
    steps: [{ index: 0, distanceMeters: 5834 }],
  };
  const shorter = {
    provider: 'Valhalla Pedestrian',
    totalDistanceMeters: 3114,
    totalDurationSeconds: 2275,
    coordinates: [[10.98, 76.96], [11.01, 76.97]],
    steps: [{ index: 0, distanceMeters: 3114 }],
  };
  const invalid = {
    provider: 'Broken',
    totalDistanceMeters: 100,
    totalDurationSeconds: 50,
    coordinates: [],
    steps: [],
  };

  assert.equal(selectShortestWalkingRoute([detour, invalid, shorter]), shorter);
  assert.equal(selectShortestWalkingRoute([invalid]), null);
});
