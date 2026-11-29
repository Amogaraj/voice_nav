import test from 'node:test';
import assert from 'node:assert/strict';
import {
  downsampleFrequencyBars,
  getMicCaptureStatus,
  startMicCapture,
  stopMicCapture,
} from '../src/services/microphoneCapture.js';
import {
  isSpeechRecognitionSupported,
  startListening,
  stopListening,
} from '../src/services/voiceInput.js';
import { acquireReliablePosition } from '../src/services/geolocationService.js';

test('downsampleFrequencyBars normalizes and downsamples frequency array cleanly', () => {
  const input = new Float32Array([0.1, 0.8, 0.2, 0.4, 0.9, 0.3, 0.0, 0.5]);
  const bars = downsampleFrequencyBars(input, 4);
  assert.equal(bars.length, 4);
  assert.ok(Math.abs(bars[0] - 0.8) < 1e-6);
  assert.ok(Math.abs(bars[1] - 0.4) < 1e-6);
  assert.ok(Math.abs(bars[2] - 0.9) < 1e-6);
  assert.ok(Math.abs(bars[3] - 0.5) < 1e-6);
  assert.deepEqual(downsampleFrequencyBars(null, 4), [0, 0, 0, 0]);
});

test('microphoneCapture reports unsupported cleanly outside browser mediaDevices', async () => {
  let receivedError = null;
  const ok = await startMicCapture({
    onError: (err) => {
      receivedError = err;
    },
  });
  assert.equal(ok, false);
  assert.equal(receivedError?.type, 'unsupported');
  assert.equal(getMicCaptureStatus(), 'ended');
  await stopMicCapture();
});

test('voiceInput handles SpeechRecognition lifecycle, interim preservation, and errors', () => {
  const originalWindow = globalThis.window;

  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      MockSpeechRecognition.instances.push(this);
    }
    start() {
      this.started = true;
    }
    stop() {
      this.stopped = true;
    }
    abort() {
      this.aborted = true;
    }
  }
  MockSpeechRecognition.instances = [];

  globalThis.window = {
    SpeechRecognition: MockSpeechRecognition,
  };

  try {
    assert.equal(isSpeechRecognitionSupported(), true);

    // 1. Test normal start + interim preservation when onend fires before isFinal
    let startedCount = 0;
    let interimSeen = '';
    let finalSeen = '';
    let endedCount = 0;

    startListening({
      lang: 'ta',
      onStart: () => {
        startedCount += 1;
      },
      onInterim: (txt) => {
        interimSeen = txt;
      },
      onResult: ({ transcript }) => {
        finalSeen = transcript;
      },
      onEnd: () => {
        endedCount += 1;
      },
    });

    const inst1 = MockSpeechRecognition.instances.at(-1);
    assert.equal(inst1.lang, 'ta-IN');
    assert.equal(inst1.interimResults, true);
    inst1.onstart();
    assert.equal(startedCount, 1);

    inst1.onresult({
      resultIndex: 0,
      results: [[{ transcript: 'Central Station', confidence: 0.9 }]],
    });
    assert.equal(interimSeen, 'Central Station');

    inst1.onend();
    assert.equal(finalSeen, 'Central Station');
    assert.equal(endedCount, 1);

    // 2. Test error mapping (permission denied, audio-capture -> microphone-in-use, language-not-supported)
    const errors = [];
    for (const rawCode of ['not-allowed', 'audio-capture', 'network', 'language-not-supported', 'no-speech']) {
      startListening({
        lang: 'ml',
        onError: (e) => errors.push(e.type),
      });
      const inst = MockSpeechRecognition.instances.at(-1);
      inst.onerror({ error: rawCode });
      inst.onend();
    }

    assert.deepEqual(errors, [
      'permission-denied',
      'microphone-in-use',
      'network-error',
      'language-not-supported',
      'no-speech',
    ]);

    // 3. Test duplicate start prevention aborts previous instance
    startListening({ lang: 'en' });
    const firstInst = MockSpeechRecognition.instances.at(-1);
    startListening({ lang: 'hi' });
    const secondInst = MockSpeechRecognition.instances.at(-1);
    assert.equal(firstInst.aborted, true);
    assert.equal(secondInst.lang, 'hi-IN');

    stopListening({ graceful: false });
    assert.equal(secondInst.aborted, true);
  } finally {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  }
});

test('acquireReliablePosition skips ±100000m coarse fix when refined GPS arrives, and rejects if accuracy stays poor', async () => {
  const navDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  const setMockGeolocation = (impl) => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: { geolocation: impl },
    });
  };

  try {
    // 1. Coarse 100000m followed by refined 18m -> resolves with 18m fix
    setMockGeolocation({
      watchPosition(onSuccess) {
        setTimeout(() => {
          onSuccess({ coords: { latitude: 10.0, longitude: 76.0, accuracy: 100000 }, timestamp: 1 });
        }, 5);
        setTimeout(() => {
          onSuccess({ coords: { latitude: 10.001, longitude: 76.001, accuracy: 18 }, timestamp: 2 });
        }, 15);
        return 1;
      },
      clearWatch() {},
    });

    const progressReadings = [];
    const pos = await acquireReliablePosition({
      targetAccuracyMeters: 100,
      maxAcceptableMeters: 250,
      timeoutMs: 400,
      onProgress: (p) => progressReadings.push(p.accuracy),
    });
    assert.equal(pos.accuracy, 18);
    assert.deepEqual(progressReadings, [100000, 18]);

    // 2. Only coarse 100000m arrives before timeout -> rejects with 'poor-accuracy'
    setMockGeolocation({
      watchPosition(onSuccess) {
        setTimeout(() => {
          onSuccess({ coords: { latitude: 10.0, longitude: 76.0, accuracy: 100000 }, timestamp: 1 });
        }, 5);
        return 2;
      },
      clearWatch() {},
    });

    await assert.rejects(
      () =>
        acquireReliablePosition({
          targetAccuracyMeters: 100,
          maxAcceptableMeters: 250,
          timeoutMs: 200,
        }),
      (err) => err?.type === 'poor-accuracy' && err?.bestAccuracy === 100000
    );

    // 3. Permission denied -> rejects immediately with 'permission-denied'
    setMockGeolocation({
      watchPosition(_onSuccess, onError) {
        setTimeout(() => onError({ code: 1, message: 'User denied Geolocation' }), 5);
        return 3;
      },
      clearWatch() {},
    });

    await assert.rejects(
      () => acquireReliablePosition({ timeoutMs: 200 }),
      (err) => err?.type === 'permission-denied'
    );
  } finally {
    if (navDesc) {
      Object.defineProperty(globalThis, 'navigator', navDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});
