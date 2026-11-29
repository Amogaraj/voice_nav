import { LANGUAGE_MAP } from '../i18n/translations.js';
import { stopSpeech } from './speechOutput.js';

function getRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getRecognitionConstructor());
}

let activeRecognition = null;
let currentSessionId = 0;
let isStarting = false;

export function isRecognitionRunning() {
  return Boolean(activeRecognition) || isStarting;
}

function detachListeners(recognition) {
  if (!recognition) return;
  recognition.onstart = null;
  recognition.onspeechstart = null;
  recognition.onresult = null;
  recognition.onnomatch = null;
  recognition.onerror = null;
  recognition.onend = null;
}

/**
 * Stop active speech recognition.
 * When `graceful` is true (user clicked Stop), calls `.stop()` so buffered speech finalizes.
 */
export function stopListening({ graceful = false } = {}) {
  isStarting = false;
  const instance = activeRecognition;
  if (!instance) return;

  if (graceful) {
    try {
      instance.stop();
      return;
    } catch {
      // Fall back to abort below
    }
  }

  currentSessionId += 1;
  activeRecognition = null;
  detachListeners(instance);
  try {
    instance.abort();
  } catch {
    // Ignore abort errors
  }
}

function normalizeRecognitionError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission-denied';
    case 'no-speech':
      return 'no-speech';
    case 'nomatch':
      return 'unclear-speech';
    case 'audio-capture':
      return 'microphone-in-use';
    case 'network':
      return 'network-error';
    case 'language-not-supported':
      return 'language-not-supported';
    case 'aborted':
      return 'aborted';
    default:
      return 'unexpected-stop';
  }
}

/**
 * Start a single-utterance voice recognition session.
 * Prevents duplicate instances, preserves interim speech on early end,
 * and cleans up all event listeners properly.
 */
export function startListening({
  lang = 'en',
  onStart,
  onInterim,
  onResult,
  onError,
  onEnd,
} = {}) {
  const RecognitionCtor = getRecognitionConstructor();
  if (!RecognitionCtor) {
    onError?.({ type: 'unsupported', raw: 'SpeechRecognition unavailable' });
    onEnd?.();
    return null;
  }

  // Prevent duplicate starts while an instance is already starting or active
  if (isStarting || activeRecognition) {
    stopListening({ graceful: false });
  }

  stopSpeech();

  const sessionId = ++currentSessionId;
  isStarting = true;

  const recognition = new RecognitionCtor();
  const langConfig = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;

  recognition.lang = langConfig.bcp47;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;

  let receivedFinalResult = false;
  let latestInterimText = '';
  let settled = false;
  let didStart = false;

  activeRecognition = recognition;

  recognition.onstart = () => {
    if (sessionId !== currentSessionId) return;
    isStarting = false;
    didStart = true;
    onStart?.();
  };

  recognition.onspeechstart = () => {
    if (sessionId !== currentSessionId) return;
    stopSpeech();
  };

  recognition.onresult = (event) => {
    if (sessionId !== currentSessionId) return;

    let interimText = '';
    let finalText = '';
    let bestConfidence = 0;

    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result[0]?.transcript?.trim() || '';
      if (!transcript) continue;

      if (result.isFinal) {
        finalText += (finalText ? ' ' : '') + transcript;
        if (typeof result[0]?.confidence === 'number') {
          bestConfidence = Math.max(bestConfidence, result[0].confidence);
        }
      } else {
        interimText += (interimText ? ' ' : '') + transcript;
      }
    }

    if (interimText) {
      latestInterimText = interimText;
      onInterim?.(interimText);
    }

    if (finalText) {
      receivedFinalResult = true;
      settled = true;
      latestInterimText = '';
      onResult?.({
        transcript: finalText.trim(),
        confidence: bestConfidence,
      });
    }
  };

  recognition.onnomatch = () => {
    if (sessionId !== currentSessionId || settled) return;
    settled = true;
    onError?.({ type: 'unclear-speech', raw: 'nomatch' });
  };

  recognition.onerror = (event) => {
    if (sessionId !== currentSessionId) return;
    isStarting = false;
    const type = normalizeRecognitionError(event?.error);

    if (type === 'aborted') {
      // If user tapped stop while interim words were already recognized, preserve them!
      if (!receivedFinalResult && latestInterimText.trim() && !settled) {
        receivedFinalResult = true;
        settled = true;
        onResult?.({ transcript: latestInterimText.trim(), confidence: 0.5 });
      } else {
        settled = true;
      }
      return;
    }

    if (!settled) {
      settled = true;
      onError?.({ type, raw: event?.error });
    }
  };

  recognition.onend = () => {
    isStarting = false;
    detachListeners(recognition);
    if (activeRecognition === recognition) {
      activeRecognition = null;
    }
    if (sessionId !== currentSessionId) return;

    // Never lose spoken interim text if recognition ends before marking final
    if (!receivedFinalResult && latestInterimText.trim() && !settled) {
      receivedFinalResult = true;
      settled = true;
      onResult?.({
        transcript: latestInterimText.trim(),
        confidence: 0.5,
      });
    } else if (!receivedFinalResult && !settled) {
      onError?.({
        type: didStart ? 'unexpected-stop' : 'no-speech',
        raw: didStart ? 'ended-without-result' : 'no-start',
      });
    }

    onEnd?.();
  };

  try {
    recognition.start();
    return recognition;
  } catch (err) {
    isStarting = false;
    detachListeners(recognition);
    if (activeRecognition === recognition) {
      activeRecognition = null;
    }
    if (sessionId === currentSessionId) {
      onError?.({ type: 'microphone-in-use', raw: err?.message });
      onEnd?.();
    }
    return null;
  }
}
