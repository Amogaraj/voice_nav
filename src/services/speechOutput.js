import { LANGUAGE_MAP } from '../i18n/translations.js';

let activeUtterance = null;
let voicesCache = [];
let lastSpokenPayload = { text: '', lang: 'en', rate: 1 };
const listeners = new Set();

function notifyListeners(speaking, paused = false) {
  listeners.forEach((cb) => {
    try {
      cb({ speaking, paused });
    } catch {
      // Ignore listener errors
    }
  });
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function loadVoices() {
  if (!isSpeechSynthesisSupported()) return [];
  voicesCache = window.speechSynthesis.getVoices() || [];
  return voicesCache;
}

export function subscribeVoicesChanged(callback) {
  if (!isSpeechSynthesisSupported()) return () => {};
  const handler = () => {
    loadVoices();
    callback(voicesCache);
  };
  window.speechSynthesis.addEventListener('voiceschanged', handler);
  return () => {
    window.speechSynthesis.removeEventListener('voiceschanged', handler);
  };
}

export function findBestVoice(langCode) {
  const voices = voicesCache.length ? voicesCache : loadVoices();
  const langConfig = LANGUAGE_MAP[langCode] || LANGUAGE_MAP.en;

  for (const preferred of langConfig.speechLangs) {
    const exact = voices.find((v) => v.lang.toLowerCase() === preferred.toLowerCase());
    if (exact) return { voice: exact, exactMatch: true };
  }

  const base = langConfig.code.toLowerCase();
  const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(base));
  if (prefixMatch) return { voice: prefixMatch, exactMatch: true };

  // Fallback to English voice if requested language is not installed on OS/browser
  const enFallback = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return { voice: enFallback || null, exactMatch: false };
}

export function hasNativeVoiceForLanguage(langCode) {
  const voices = voicesCache.length ? voicesCache : loadVoices();
  if (!voices.length) return true; // Voices may still be loading asynchronously
  return findBestVoice(langCode).exactMatch;
}

export function subscribeSpeakingState(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function stopSpeech() {
  if (!isSpeechSynthesisSupported()) return;
  activeUtterance = null;
  window.speechSynthesis.cancel();
  notifyListeners(false, false);
}

export function pauseSpeech() {
  if (!isSpeechSynthesisSupported()) return;
  if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
    window.speechSynthesis.pause();
    notifyListeners(false, true);
  }
}

export function resumeSpeech() {
  if (!isSpeechSynthesisSupported()) return;
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
    notifyListeners(true, false);
  }
}

export function isSpeaking() {
  if (!isSpeechSynthesisSupported()) return false;
  return window.speechSynthesis.speaking && !window.speechSynthesis.paused;
}

export function repeatLastSpeech(overrideRate = null) {
  if (!lastSpokenPayload.text) return false;
  speak(lastSpokenPayload.text, {
    lang: lastSpokenPayload.lang,
    rate: overrideRate ?? lastSpokenPayload.rate,
  });
  return true;
}

/**
 * Speak text using Web SpeechSynthesis API.
 * Cancels any currently playing speech by default so new responses stay timely.
 */
export function speak(text, { lang = 'en', rate = 0.96, onStart, onEnd, onError } = {}) {
  if (!text) return;

  lastSpokenPayload = { text, lang, rate };

  if (!isSpeechSynthesisSupported()) {
    onError?.({ code: 'unsupported' });
    onEnd?.();
    return;
  }

  try {
    // Always cancel first to avoid Chrome speechSynthesis queue lockups
    window.speechSynthesis.cancel();

    const utterance = new window.SpeechSynthesisUtterance(text);
    const langConfig = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;
    const { voice, exactMatch } = findBestVoice(lang);

    utterance.lang = exactMatch && voice ? voice.lang : langConfig.bcp47;
    if (voice && exactMatch) {
      utterance.voice = voice;
    }
    utterance.rate = rate;
    utterance.pitch = 1;
    utterance.volume = 1;

    activeUtterance = utterance;

    utterance.onstart = () => {
      notifyListeners(true, false);
      onStart?.();
    };

    utterance.onend = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      notifyListeners(false, false);
      onEnd?.();
    };

    utterance.onerror = (event) => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      notifyListeners(false, false);
      const errCode = event?.error || 'synthesis-error';
      if (errCode !== 'interrupted' && errCode !== 'canceled') {
        onError?.({ code: errCode });
      }
      onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    activeUtterance = null;
    notifyListeners(false, false);
    onError?.({ code: 'synthesis-error', message: err?.message });
    onEnd?.();
  }
}
