import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_MAP, LANGUAGES, TRANSLATIONS } from './i18n/translations.js';
import {
  hasNativeVoiceForLanguage,
  loadVoices,
  repeatLastSpeech,
  speak,
  stopSpeech,
  subscribeSpeakingState,
  subscribeVoicesChanged,
} from './services/speechOutput.js';
import {
  isMicrophoneCaptureSupported,
  startMicCapture,
  stopMicCapture,
} from './services/microphoneCapture.js';
import {
  isSpeechRecognitionSupported,
  startListening,
  stopListening,
} from './services/voiceInput.js';
import {
  acquireReliablePosition,
  requestCurrentPosition,
  watchUserPosition,
} from './services/geolocationService.js';
import {
  reverseGeocode,
  searchDestinations,
} from './services/destinationSearch.js';
import { generateWalkingRoute } from './services/routingService.js';
import {
  evaluateNavigationProgress,
  extractDestinationQuery,
  extractStartLocationQuery,
  formatDistance,
  formatDuration,
  formatStepInstruction,
  NAV_COMMANDS,
  NAVIGATION_STATES,
  parseConfirmationIntent,
  parseNavigationCommand,
  transitionNavigationState,
  VOICE_STATES,
} from './services/navigationEngine.js';
import { ScreenReaderAnnouncer } from './components/ScreenReaderAnnouncer.jsx';
import { WelcomeLanguageScreen } from './components/WelcomeLanguageScreen.jsx';
import { HomeListeningScreen } from './components/HomeListeningScreen.jsx';
import { ConfirmationScreen } from './components/ConfirmationScreen.jsx';
import { LocationDetectionScreen } from './components/LocationDetectionScreen.jsx';
import { NavigationScreens } from './components/NavigationScreens.jsx';
import { HelpScreen } from './components/HelpScreen.jsx';
import { ErrorStateScreen } from './components/ErrorStateScreen.jsx';
import './App.css';

const EMPTY_FREQUENCIES = Array(24).fill(0);
const STORAGE_LANG_KEY = 'voicepath-lang';

function getBrowserSuggestedLang() {
  if (typeof navigator === 'undefined') return 'en';
  const raw = (navigator.language || 'en').toLowerCase();
  if (raw.startsWith('ta')) return 'ta';
  if (raw.startsWith('hi')) return 'hi';
  if (raw.startsWith('ml')) return 'ml';
  return 'en';
}

function getSavedLanguage() {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_LANG_KEY);
    if (saved && LANGUAGE_MAP[saved]) return saved;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function App() {
  const savedLang = getSavedLanguage();
  const suggestedLang = getBrowserSuggestedLang();
  const suggestedLangObj = LANGUAGE_MAP[suggestedLang] || LANGUAGES[0];

  const [lang, setLang] = useState(savedLang || suggestedLang);
  const [setupComplete, setSetupComplete] = useState(Boolean(savedLang));
  const [showHelp, setShowHelp] = useState(false);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [voicesVersion, setVoicesVersion] = useState(0);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Independent Navigation State: 'not-started' | 'calculating' | 'active' | 'paused' | 'arrived' | 'stopped'
  const [navigationState, setNavigationState] = useState(NAVIGATION_STATES.NOT_STARTED);
  // Pre-navigation UI step: 'idle' | 'searching' | 'confirming' | 'checking-gps' | 'routing'
  const [flowStep, setFlowStep] = useState('idle');

  // Independent Voice Recognition State: 'idle' | 'requesting-permission' | 'listening' | 'processing' | 'error'
  const [listeningState, setListeningState] = useState(VOICE_STATES.IDLE);
  const [frequencies, setFrequencies] = useState(EMPTY_FREQUENCIES);

  // Separate non-pausing alerts for GPS reliability or temporary mic errors during active navigation
  const [gpsWarning, setGpsWarning] = useState(null);
  const [voiceErrorBanner, setVoiceErrorBanner] = useState(null);
  const [errorState, setErrorState] = useState(null);

  // Centralized screen-reader live regions
  const [srPolite, setSrPolite] = useState('');
  const [srAssertive, setSrAssertive] = useState('');

  const [lastTranscript, setLastTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');

  // Found destination candidates from real Nominatim/Photon search
  const [candidateList, setCandidateList] = useState([]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const candidateDestination = candidateList[candidateIndex] || null;

  const [route, setRoute] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [realPosition, setRealPosition] = useState(null);
  const [isManualOrigin, setIsManualOrigin] = useState(false);
  const [gpsDetectedInFlow, setGpsDetectedInFlow] = useState(false);
  const [gpsProgress, setGpsProgress] = useState(null);

  const speechRecSupported = isSpeechRecognitionSupported();
  const micBtnRef = useRef(null);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const hasNativeVoice = useMemo(() => {
    void voicesVersion;
    return hasNativeVoiceForLanguage(lang);
  }, [lang, voicesVersion]);

  const navMetrics = useMemo(() => {
    const isNavOngoing =
      navigationState === NAVIGATION_STATES.ACTIVE ||
      navigationState === NAVIGATION_STATES.PAUSED;

    if (!isNavOngoing || !route || !candidateDestination || !realPosition) {
      return {
        remainingDistanceMeters: route?.totalDistanceMeters || 0,
        remainingDurationSeconds: route?.totalDurationSeconds || 0,
        distanceToNextStep: route?.steps?.[0]?.distanceMeters || route?.totalDistanceMeters || 0,
      };
    }

    if (isManualOrigin) {
      const steps = route.steps || [];
      const clampedIdx = Math.min(currentStepIndex, Math.max(0, steps.length - 1));
      let remMeters = 0;
      let remSeconds = 0;
      for (let i = clampedIdx; i < steps.length; i += 1) {
        remMeters += steps[i].distanceMeters || 0;
        remSeconds += steps[i].durationSeconds || 0;
      }
      return {
        remainingDistanceMeters: remMeters,
        remainingDurationSeconds: remSeconds || Math.round(remMeters / 1.25),
        distanceToNextStep: steps[clampedIdx]?.distanceMeters ?? remMeters,
      };
    }

    const progress = evaluateNavigationProgress({
      position: realPosition,
      route,
      currentStepIndex,
      destination: candidateDestination,
    });
    if (!progress) {
      return {
        remainingDistanceMeters: route.totalDistanceMeters,
        remainingDurationSeconds: route.totalDurationSeconds,
        distanceToNextStep: 0,
      };
    }
    return {
      remainingDistanceMeters: progress.remainingDistanceMeters,
      remainingDurationSeconds: progress.remainingDurationSeconds,
      distanceToNextStep: progress.distanceToNextStep,
    };
  }, [navigationState, route, candidateDestination, realPosition, currentStepIndex, isManualOrigin]);

  const langRef = useRef(lang);
  const setupCompleteRef = useRef(setupComplete);
  const showHelpRef = useRef(showHelp);
  const navStateRef = useRef(navigationState);
  const flowStepRef = useRef(flowStep);
  const listeningStateRef = useRef(listeningState);
  const routeRef = useRef(route);
  const currentStepRef = useRef(currentStepIndex);
  const candidateListRef = useRef(candidateList);
  const candidateIndexRef = useRef(candidateIndex);
  const posRef = useRef(realPosition);
  const navMetricsRef = useRef(navMetrics);
  const lastRerouteAtRef = useRef(0);
  const isReroutingRef = useRef(false);
  const lastGpsUpdateAtRef = useRef(0);
  const lowAccuracyWarnedRef = useRef(false);
  const approachingAnnouncedRef = useRef(false);
  const dualStreamRetriedRef = useRef(false);
  const awaitingManualStartRef = useRef(false);
  const lastManualStartQueryRef = useRef('');
  const lastFailedOpRef = useRef(null);

  useEffect(() => {
    langRef.current = lang;
    setupCompleteRef.current = setupComplete;
    showHelpRef.current = showHelp;
    navStateRef.current = navigationState;
    flowStepRef.current = flowStep;
    listeningStateRef.current = listeningState;
    routeRef.current = route;
    currentStepRef.current = currentStepIndex;
    candidateListRef.current = candidateList;
    candidateIndexRef.current = candidateIndex;
    posRef.current = realPosition;
    navMetricsRef.current = navMetrics;
  }, [
    lang,
    setupComplete,
    showHelp,
    navigationState,
    flowStep,
    listeningState,
    route,
    currentStepIndex,
    candidateList,
    candidateIndex,
    realPosition,
    navMetrics,
  ]);

  const announce = useCallback((text, { overrideLang = null, urgent = false } = {}) => {
    const targetLang = overrideLang || langRef.current;
    if (urgent) {
      setSrAssertive('');
      setTimeout(() => setSrAssertive(text), 20);
    } else {
      setSrPolite('');
      setTimeout(() => setSrPolite(text), 20);
    }

    speak(text, {
      lang: targetLang,
      rate: 0.98,
      onError: (err) => {
        if (err?.code === 'not-allowed') {
          setNeedsAudioUnlock(true);
        }
      },
      onStart: () => {
        setNeedsAudioUnlock(false);
      },
    });
  }, []);

  useEffect(() => {
    loadVoices();
    const unsubVoices = subscribeVoicesChanged(() => {
      setVoicesVersion((v) => v + 1);
    });
    const unsubSpeaking = subscribeSpeakingState(({ speaking }) => {
      setIsSpeaking(speaking);
    });
    return () => {
      unsubVoices();
      unsubSpeaking();
    };
  }, []);

  // Announce opening welcome / setup message when app mounts
  useEffect(() => {
    const timer = setTimeout(() => {
      if (savedLang) {
        const savedT = TRANSLATIONS[savedLang] || TRANSLATIONS.en;
        setSrPolite(savedT.welcomeGreeting);
        speak(savedT.welcomeGreeting, {
          lang: savedLang,
          onError: (err) => {
            if (err?.code === 'not-allowed') setNeedsAudioUnlock(true);
          },
        });
      } else {
        const sugT = TRANSLATIONS[suggestedLang] || TRANSLATIONS.en;
        const msg = `${sugT.browserSuggestion(suggestedLangObj.label)} ${sugT.setupPermissionsInfo}`;
        setSrPolite(msg);
        speak(msg, {
          lang: suggestedLang,
          onError: (err) => {
            if (err?.code === 'not-allowed') setNeedsAudioUnlock(true);
          },
        });
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      stopSpeech();
      stopListening({ graceful: false });
      stopMicCapture();
    };
  }, [savedLang, suggestedLang, suggestedLangObj.label]);

  const stopNavigation = useCallback(
    (reasonAnnouncement = null) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      setNavigationState((prev) => transitionNavigationState(prev, 'USER_STOP'));
      setRoute(null);
      setCurrentStepIndex(0);
      setIsManualOrigin(false);
      awaitingManualStartRef.current = false;
      setGpsWarning(null);
      setVoiceErrorBanner(null);
      approachingAnnouncedRef.current = false;
      setGpsDetectedInFlow(false);
      setFlowStep('idle');
      announce(reasonAnnouncement || currentT.navStoppedAnnouncement);
    },
    [announce]
  );

  const handleReroute = useCallback(
    async (origin, destination) => {
      const now = Date.now();
      if (isReroutingRef.current || now - lastRerouteAtRef.current < 15000) return;

      isReroutingRef.current = true;
      lastRerouteAtRef.current = now;
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;

      try {
        const newRoute = await generateWalkingRoute(origin, destination);
        setRoute(newRoute);
        setCurrentStepIndex(0);
        const firstInstr = formatStepInstruction(newRoute.steps[0], langRef.current);
        announce(firstInstr);
      } catch {
        setGpsWarning(currentT.routeFailed);
        announce(currentT.routeFailed, { urgent: true });
      } finally {
        isReroutingRef.current = false;
      }
    },
    [announce]
  );

  const processNavigationPosition = useCallback(
    (pos) => {
      const activeDest = candidateListRef.current[candidateIndexRef.current];
      // Only advance navigation when navigationState is ACTIVE (not paused/stopped/arrived)
      if (navStateRef.current !== NAVIGATION_STATES.ACTIVE) return;
      if (!routeRef.current || !activeDest) return;

      const currentLang = langRef.current;
      const currentT = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
      const progress = evaluateNavigationProgress({
        position: pos,
        route: routeRef.current,
        currentStepIndex: currentStepRef.current,
        destination: activeDest,
      });

      if (!progress) return;

      if (progress.arrived) {
        setNavigationState((prev) => transitionNavigationState(prev, 'ARRIVED'));
        setGpsWarning(null);
        setVoiceErrorBanner(null);
        setFlowStep('idle');
        announce(currentT.arrivedAnnouncement(activeDest.name), { urgent: true });
        return;
      }

      if (progress.approaching && !approachingAnnouncedRef.current) {
        approachingAnnouncedRef.current = true;
        announce(currentT.approachingAnnouncement(activeDest.name));
      }

      if (progress.offRoute) {
        announce(currentT.offRouteWarning(formatDistance(progress.deviationMeters, currentLang)), {
          urgent: true,
        });
        handleReroute(pos, activeDest);
        return;
      }

      if (progress.stepChanged) {
        setCurrentStepIndex(progress.nextStepIndex);
        const stepInstr = formatStepInstruction(
          routeRef.current.steps[progress.nextStepIndex],
          currentLang
        );
        announce(stepInstr);
      }
    },
    [announce, handleReroute]
  );

  const handleRealPositionUpdate = useCallback(
    (pos) => {
      lastGpsUpdateAtRef.current = Date.now();
      setRealPosition(pos);

      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;

      // Never automatically pause navigation due to GPS accuracy; warn honestly instead
      if (pos.accuracyLevel === 'unreliable' || pos.accuracyLevel === 'low') {
        const warningMsg = currentT.gpsInaccurateWarning(pos.accuracy);
        setGpsWarning(warningMsg);
        if (!lowAccuracyWarnedRef.current && navStateRef.current === NAVIGATION_STATES.ACTIVE) {
          announce(warningMsg, { urgent: true });
          lowAccuracyWarnedRef.current = true;
        }
        if (pos.accuracyLevel === 'unreliable') {
          return;
        }
      } else {
        lowAccuracyWarnedRef.current = false;
        setGpsWarning(null);
      }

      processNavigationPosition(pos);
    },
    [announce, processNavigationPosition]
  );

  // Watch GPS strictly while navigation is ACTIVE with real GPS (never watch on manual start)
  useEffect(() => {
    if (navigationState !== NAVIGATION_STATES.ACTIVE || isManualOrigin) {
      return undefined;
    }

    lastGpsUpdateAtRef.current = Date.now();
    const stopWatch = watchUserPosition({
      onUpdate: handleRealPositionUpdate,
      onError: (err) => {
        const errStatus = err?.type || 'unavailable';
        const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
        if (errStatus === 'permission-denied') {
          setErrorState({ type: 'gps-error', message: currentT.gpsPermissionDenied });
          stopNavigation(currentT.gpsLostDuringNav);
        } else {
          const msg = errStatus === 'timeout' ? currentT.gpsTimeout : currentT.gpsUnavailable;
          setGpsWarning(msg);
          announce(msg, { urgent: true });
        }
      },
    });

    const stallTimer = setInterval(() => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const msSinceUpdate = Date.now() - lastGpsUpdateAtRef.current;
      if (msSinceUpdate > 30000) {
        setGpsWarning(currentT.gpsUnavailable);
      }
    }, 8000);

    return () => {
      stopWatch();
      clearInterval(stallTimer);
    };
  }, [navigationState, isManualOrigin, handleRealPositionUpdate, stopNavigation, announce]);

  const mapGpsErrorMessage = useCallback((errType) => {
    const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
    switch (errType) {
      case 'permission-denied':
        return currentT.gpsPermissionDenied;
      case 'timeout':
        return currentT.gpsTimeout;
      default:
        return currentT.gpsUnavailable;
    }
  }, []);

  /**
   * Screen 6 -> Screen 7: Automatic GPS (with bounded retry on sub-10km coarse fix) + Shortest Walking Route.
   * Preserves the saved destination if real GPS is insufficient or unavailable so the user can retry GPS
   * or speak/type a manual starting location.
   */
  const confirmAndStartNavigation = useCallback(
    async (destination) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const currentLang = langRef.current;

      setErrorState(null);
      setGpsWarning(null);
      setVoiceErrorBanner(null);
      setIsManualOrigin(false);
      awaitingManualStartRef.current = false;
      lastFailedOpRef.current = null;
      setGpsDetectedInFlow(false);
      setGpsProgress(null);
      setFlowStep('checking-gps');
      setNavigationState((prev) => transitionNavigationState(prev, 'CALCULATE_START'));
      approachingAnnouncedRef.current = false;
      announce(currentT.checkingGpsForNav(destination.name));

      const attemptAcquire = (timeoutMs) =>
        acquireReliablePosition({
          targetAccuracyMeters: 100,
          maxAcceptableMeters: 250,
          timeoutMs,
          onProgress: (info) => {
            setGpsProgress(info);
          },
        });

      let originPos;
      try {
        try {
          originPos = await attemptAcquire(5500);
        } catch (firstErr) {
          if (
            firstErr?.type === 'poor-accuracy' &&
            typeof firstErr.bestAccuracy === 'number' &&
            firstErr.bestAccuracy < 10000
          ) {
            announce(currentT.gpsRetryingInaccurate);
            originPos = await attemptAcquire(3000);
          } else {
            throw firstErr;
          }
        }
        lastGpsUpdateAtRef.current = Date.now();
        setRealPosition(originPos);
        setGpsDetectedInFlow(true);
      } catch (gpsErr) {
        // Keep destination preserved in candidateList/candidateIndex!
        setFlowStep('gps-insufficient');
        setNavigationState((prev) => transitionNavigationState(prev, 'GPS_INSUFFICIENT'));
        if (gpsErr?.type === 'poor-accuracy') {
          const msg = currentT.gpsCannotDetermineAskStart(destination.name, gpsErr.bestAccuracy);
          setErrorState({ type: 'gps-poor-accuracy', message: msg });
          announce(msg, { urgent: true });
        } else {
          const baseErr = mapGpsErrorMessage(gpsErr?.type);
          const askStart = currentT.gpsCannotDetermineAskStart(destination.name, null);
          setErrorState({ type: 'gps-error', message: `${baseErr} ${askStart}` });
          announce(`${baseErr} ${askStart}`, { urgent: true });
        }
        return;
      }

      setFlowStep('routing');
      announce(currentT.gpsDetectedCalculating);

      try {
        const generated = await generateWalkingRoute(originPos, destination);
        setRoute(generated);
        setCurrentStepIndex(0);
        setFlowStep('idle');
        setNavigationState((prev) => transitionNavigationState(prev, 'ROUTE_READY'));

        if (originPos.accuracyLevel === 'low') {
          setGpsWarning(currentT.gpsInaccurateWarning(originPos.accuracy));
        }

        const firstInstr = formatStepInstruction(generated.steps?.[0], currentLang);
        const distText = formatDistance(generated.totalDistanceMeters, currentLang);
        const durText = formatDuration(generated.totalDurationSeconds, currentLang);
        announce(currentT.routeReadyPrompt(destination.name, distText, durText, firstInstr));
      } catch (routeErr) {
        lastFailedOpRef.current = 'route-gps';
        setFlowStep('idle');
        setNavigationState((prev) => transitionNavigationState(prev, 'ROUTE_ERROR'));
        const honestErr = routeErr?.message
          ? `${currentT.routeProviderUnsupported} (${routeErr.message})`
          : currentT.routeProviderUnsupported;
        setErrorState({ type: 'route-error', message: honestErr });
        announce(currentT.routeProviderUnsupported, { urgent: true });
      }
    },
    [announce, mapGpsErrorMessage]
  );

  /**
   * Geocode a manual starting location when GPS is unavailable/insufficient and generate a real walking route.
   */
  const startFromManualOrigin = useCallback(
    async (startQuery) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const currentLang = langRef.current;
      const activeDest = candidateListRef.current[candidateIndexRef.current];
      if (!activeDest) return;

      const cleanedStart = extractStartLocationQuery(startQuery);
      lastManualStartQueryRef.current = cleanedStart;
      lastFailedOpRef.current = null;
      setErrorState(null);
      setFlowStep('routing');
      setNavigationState((prev) => transitionNavigationState(prev, 'CALCULATE_START'));
      announce(currentT.searchingFor(cleanedStart));

      let startPlace;
      try {
        const startMatches = await searchDestinations(cleanedStart, {
          lang: currentLang,
          originPosition: activeDest,
        });
        if (!startMatches.length) {
          const msg = currentT.manualStartNoResults(cleanedStart);
          setFlowStep('gps-insufficient');
          setNavigationState((prev) => transitionNavigationState(prev, 'GPS_INSUFFICIENT'));
          setErrorState({ type: 'gps-poor-accuracy', message: msg });
          announce(msg, { urgent: true });
          return;
        }
        startPlace = startMatches[0];
      } catch {
        lastFailedOpRef.current = 'manual-start';
        setFlowStep('gps-insufficient');
        setNavigationState((prev) => transitionNavigationState(prev, 'GPS_INSUFFICIENT'));
        setErrorState({ type: 'network-error', message: currentT.searchFailed });
        announce(currentT.searchFailed, { urgent: true });
        return;
      }

      const manualOriginPos = {
        lat: startPlace.lat,
        lon: startPlace.lon,
        accuracy: null,
        accuracyLevel: 'manual',
        isManual: true,
        label: startPlace.shortAddress,
        timestamp: Date.now(),
      };

      try {
        const generated = await generateWalkingRoute(manualOriginPos, activeDest);
        setRealPosition(manualOriginPos);
        setIsManualOrigin(true);
        setRoute(generated);
        setCurrentStepIndex(0);
        setFlowStep('idle');
        setNavigationState((prev) => transitionNavigationState(prev, 'ROUTE_READY'));

        const firstInstr = formatStepInstruction(generated.steps?.[0], currentLang);
        const distText = formatDistance(generated.totalDistanceMeters, currentLang);
        const durText = formatDuration(generated.totalDurationSeconds, currentLang);
        announce(
          currentT.manualStartReadyPrompt(
            startPlace.name,
            activeDest.name,
            distText,
            durText,
            firstInstr
          )
        );
      } catch (routeErr) {
        lastFailedOpRef.current = 'manual-start';
        setRealPosition(manualOriginPos);
        setIsManualOrigin(true);
        setFlowStep('gps-insufficient');
        setNavigationState((prev) => transitionNavigationState(prev, 'ROUTE_ERROR'));
        const honestErr = routeErr?.message
          ? `${currentT.routeProviderUnsupported} (${routeErr.message})`
          : currentT.routeProviderUnsupported;
        setErrorState({ type: 'route-error', message: honestErr });
        announce(currentT.routeProviderUnsupported, { urgent: true });
      }
    },
    [announce]
  );

  /**
   * Screen 4 -> Screen 5: Search real destination completely independent of GPS errors or coarse fixes.
   */
  const executeDestinationSearch = useCallback(
    async (rawQuery) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const currentLang = langRef.current;
      const cleanedQuery = extractDestinationQuery(rawQuery);

      setErrorState(null);
      awaitingManualStartRef.current = false;
      lastFailedOpRef.current = null;
      setFlowStep('searching');
      setListeningState(VOICE_STATES.PROCESSING);
      announce(currentT.searchingFor(cleanedQuery));

      // Bias search only when reliable real GPS is already known; never bias with ±100000m fixes.
      const reliableBiasPos =
        posRef.current &&
        !posRef.current.isManual &&
        posRef.current.accuracyLevel !== 'unreliable'
          ? posRef.current
          : null;

      try {
        const matches = await searchDestinations(cleanedQuery, {
          lang: currentLang,
          originPosition: reliableBiasPos,
        });

        if (!matches.length) {
          setCandidateList([]);
          setCandidateIndex(0);
          setFlowStep('idle');
          setListeningState(VOICE_STATES.IDLE);
          setErrorState({ type: 'speech-unclear', message: currentT.noResultsFound(cleanedQuery) });
          announce(currentT.noResultsFound(cleanedQuery), { urgent: true });
          return;
        }

        setCandidateList(matches);
        setCandidateIndex(0);
        setFlowStep('confirming');
        setListeningState(VOICE_STATES.IDLE);

        const first = matches[0];
        const distText =
          first.distanceMeters !== null ? formatDistance(first.distanceMeters, currentLang) : '';
        announce(currentT.foundSingleConfirm(first.shortAddress, distText));
      } catch {
        lastFailedOpRef.current = 'search';
        setCandidateList([]);
        setCandidateIndex(0);
        setFlowStep('idle');
        setListeningState(VOICE_STATES.ERROR);
        setErrorState({ type: 'network-error', message: currentT.searchFailed });
        announce(currentT.searchFailed, { urgent: true });
      }
    },
    [announce]
  );

  const handleRejectCandidate = useCallback(() => {
    const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
    const currentLang = langRef.current;
    const nextIdx = candidateIndexRef.current + 1;
    const list = candidateListRef.current;

    if (nextIdx < list.length) {
      setCandidateIndex(nextIdx);
      const nextMatch = list[nextIdx];
      const distText =
        nextMatch.distanceMeters !== null
          ? formatDistance(nextMatch.distanceMeters, currentLang)
          : '';
      announce(currentT.foundNextConfirm(nextMatch.shortAddress, distText));
    } else {
      setCandidateList([]);
      setCandidateIndex(0);
      setFlowStep('idle');
      announce(currentT.askDestinationPrompt);
    }
  }, [announce]);

  const handleExplicitPause = useCallback(() => {
    if (navStateRef.current !== NAVIGATION_STATES.ACTIVE) return;
    const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
    setNavigationState((prev) => transitionNavigationState(prev, 'USER_PAUSE'));
    announce(currentT.navPausedManual);
  }, [announce]);

  const handleResumeNavigation = useCallback(async () => {
    const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
    const currentLang = langRef.current;
    const activeRoute = routeRef.current;
    const activeDest = candidateListRef.current[candidateIndexRef.current];

    if (!activeRoute || !activeRoute.steps?.length || !activeDest) {
      setNavigationState(NAVIGATION_STATES.NOT_STARTED);
      announce(currentT.startNavNoDestPrompt);
      return;
    }

    if (posRef.current?.isManual && posRef.current) {
      setNavigationState(NAVIGATION_STATES.ACTIVE);
      const step = activeRoute.steps?.[currentStepRef.current];
      const instr = step ? formatStepInstruction(step, currentLang) : '';
      announce(currentT.continueNavResponse(instr));
      return;
    }

    let freshPos;
    try {
      freshPos = await requestCurrentPosition({ timeout: 10000, maximumAge: 3000 });
      lastGpsUpdateAtRef.current = Date.now();
      setRealPosition(freshPos);
    } catch (gpsErr) {
      const msg = mapGpsErrorMessage(gpsErr?.type);
      setGpsWarning(msg);
      announce(msg, { urgent: true });
      return;
    }

    let resumedRoute = activeRoute;
    let resumedStepIndex = currentStepRef.current;

    const progress = evaluateNavigationProgress({
      position: freshPos,
      route: activeRoute,
      currentStepIndex: currentStepRef.current,
      destination: activeDest,
    });

    if (progress?.arrived) {
      setNavigationState((prev) => transitionNavigationState(prev, 'ARRIVED'));
      announce(currentT.arrivedAnnouncement(activeDest.name), { urgent: true });
      return;
    }

    if (progress?.offRoute) {
      try {
        resumedRoute = await generateWalkingRoute(freshPos, activeDest);
        setRoute(resumedRoute);
        resumedStepIndex = 0;
        setCurrentStepIndex(0);
      } catch {
        setGpsWarning(currentT.routeFailed);
        announce(currentT.routeFailed, { urgent: true });
        return;
      }
    } else if (progress) {
      resumedStepIndex = progress.nextStepIndex;
      setCurrentStepIndex(progress.nextStepIndex);
    }

    setGpsWarning(
      freshPos.accuracyLevel === 'unreliable' || freshPos.accuracyLevel === 'low'
        ? currentT.gpsInaccurateWarning(freshPos.accuracy)
        : null
    );
    setNavigationState(NAVIGATION_STATES.ACTIVE);

    const step = resumedRoute.steps?.[resumedStepIndex];
    const instr = step ? formatStepInstruction(step, currentLang) : '';
    announce(currentT.continueNavResponse(instr));
  }, [announce, mapGpsErrorMessage]);

  const runVoiceCommand = useCallback(
    async (command) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const currentLang = langRef.current;
      const activeRoute = routeRef.current;
      const stepIdx = currentStepRef.current;
      const metrics = navMetricsRef.current;
      const isNavSession =
        navStateRef.current === NAVIGATION_STATES.ACTIVE ||
        navStateRef.current === NAVIGATION_STATES.PAUSED;

      switch (command) {
        case NAV_COMMANDS.HELP: {
          setShowHelp(true);
          announce(isNavSession ? currentT.helpNavResponse : currentT.helpGlobalResponse);
          break;
        }

        case NAV_COMMANDS.FIND_DESTINATION: {
          if (isNavSession) {
            stopNavigation(currentT.findDestPrompt);
          } else {
            announce(currentT.findDestPrompt);
          }
          break;
        }

        case NAV_COMMANDS.START_NAVIGATION: {
          const activeCandidate = candidateListRef.current[candidateIndexRef.current];
          if (navStateRef.current === NAVIGATION_STATES.PAUSED) {
            await handleResumeNavigation();
          } else if (navStateRef.current === NAVIGATION_STATES.ACTIVE) {
            const step = activeRoute?.steps?.[stepIdx];
            announce(
              currentT.continueNavResponse(step ? formatStepInstruction(step, currentLang) : '')
            );
          } else if (flowStepRef.current === 'confirming' && activeCandidate) {
            confirmAndStartNavigation(activeCandidate);
          } else {
            announce(currentT.startNavNoDestPrompt);
          }
          break;
        }

        case NAV_COMMANDS.WHERE_AM_I: {
          if (posRef.current?.isManual) {
            const remDistText = activeRoute
              ? formatDistance(metrics.remainingDistanceMeters, currentLang)
              : '';
            announce(currentT.manualWhereAmI(posRef.current.label || 'your selected point', remDistText));
            break;
          }

          let pos = posRef.current;
          if (!pos) {
            try {
              pos = await requestCurrentPosition({ timeout: 10000, maximumAge: 5000 });
              setRealPosition(pos);
            } catch (gpsErr) {
              const msg = mapGpsErrorMessage(gpsErr?.type);
              setErrorState({ type: 'gps-error', message: msg });
              announce(msg, { urgent: true });
              return;
            }
          }
          try {
            const place = await reverseGeocode(pos.lat, pos.lon, currentLang);
            const remDistText = activeRoute
              ? formatDistance(metrics.remainingDistanceMeters, currentLang)
              : '';
            announce(currentT.whereAmIResponse(place, remDistText));
          } catch {
            announce(currentT.whereAmIResponse(null, ''));
          }
          break;
        }

        case NAV_COMMANDS.REPEAT_DIRECTION: {
          const step = activeRoute?.steps?.[stepIdx];
          if (step) {
            announce(formatStepInstruction(step, currentLang));
          } else {
            repeatLastSpeech(0.98);
          }
          break;
        }

        case NAV_COMMANDS.NEXT_TURN: {
          const nextStep = activeRoute?.steps?.[stepIdx + 1];
          if (!nextStep) {
            announce(currentT.noNextTurn);
          } else {
            const nextInstr = formatStepInstruction(nextStep, currentLang);
            const distText = formatDistance(metrics.distanceToNextStep, currentLang);
            announce(currentT.nextTurnResponse(distText, nextInstr));
          }
          break;
        }

        case NAV_COMMANDS.DISTANCE_REMAINING: {
          if (!activeRoute) {
            announce(currentT.startNavNoDestPrompt);
            return;
          }
          const distText = formatDistance(metrics.remainingDistanceMeters, currentLang);
          const durText = formatDuration(metrics.remainingDurationSeconds, currentLang);
          announce(currentT.howFarResponse(distText, durText));
          break;
        }

        case NAV_COMMANDS.PAUSE_NAVIGATION: {
          handleExplicitPause();
          break;
        }

        case NAV_COMMANDS.CONTINUE_NAVIGATION: {
          await handleResumeNavigation();
          break;
        }

        case NAV_COMMANDS.STOP_NAVIGATION: {
          stopNavigation();
          break;
        }

        default:
          announce(currentT.commandNotRecognized);
      }
    },
    [
      announce,
      confirmAndStartNavigation,
      handleExplicitPause,
      handleResumeNavigation,
      mapGpsErrorMessage,
      stopNavigation,
    ]
  );

  const handleLanguageCardClick = (newLang) => {
    setLang(newLang);
    const langObj = LANGUAGE_MAP[newLang] || LANGUAGES[0];
    announce(`Selected ${langObj.label}`, { overrideLang: newLang });
  };

  const handleLanguageContinue = (chosenLang) => {
    setLang(chosenLang);
    setErrorState(null);
    setSetupComplete(true);
    try {
      window.localStorage.setItem(STORAGE_LANG_KEY, chosenLang);
    } catch {
      // Ignore storage errors
    }
    const newT = TRANSLATIONS[chosenLang] || TRANSLATIONS.en;
    announce(newT.welcomeGreeting, { overrideLang: chosenLang });
    setTimeout(() => {
      micBtnRef.current?.focus();
    }, 100);
  };

  const handleVoiceTranscript = useCallback(
    (transcript) => {
      const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
      const currentNavState = navStateRef.current;
      const currentFlowStep = flowStepRef.current;

      setLastTranscript(transcript);
      setInterimTranscript('');
      setErrorState(null);
      setVoiceErrorBanner(null);
      setListeningState(VOICE_STATES.IDLE);

      if (awaitingManualStartRef.current) {
        awaitingManualStartRef.current = false;
        startFromManualOrigin(transcript);
        return;
      }

      // Voice commands work during ACTIVE or PAUSED navigation without ever changing pause unexpectedly
      if (
        currentNavState === NAVIGATION_STATES.ACTIVE ||
        currentNavState === NAVIGATION_STATES.PAUSED
      ) {
        const cmd = parseNavigationCommand(transcript);
        if (cmd) {
          runVoiceCommand(cmd);
        } else {
          announce(currentT.commandNotRecognized);
        }
        return;
      }

      if (currentFlowStep === 'confirming') {
        const intent = parseConfirmationIntent(transcript);
        const activeCandidate = candidateListRef.current[candidateIndexRef.current];
        if (intent === 'YES' && activeCandidate) {
          confirmAndStartNavigation(activeCandidate);
          return;
        }
        if (intent === 'NO') {
          handleRejectCandidate();
          return;
        }
        executeDestinationSearch(transcript);
        return;
      }

      const globalCmd = parseNavigationCommand(transcript);
      if (
        globalCmd &&
        [
          NAV_COMMANDS.HELP,
          NAV_COMMANDS.WHERE_AM_I,
          NAV_COMMANDS.FIND_DESTINATION,
          NAV_COMMANDS.START_NAVIGATION,
        ].includes(globalCmd)
      ) {
        runVoiceCommand(globalCmd);
        return;
      }

      executeDestinationSearch(transcript);
    },
    [
      announce,
      confirmAndStartNavigation,
      executeDestinationSearch,
      handleRejectCandidate,
      runVoiceCommand,
      startFromManualOrigin,
    ]
  );

  const mapSpeechErrorToUi = useCallback((errType) => {
    const currentT = TRANSLATIONS[langRef.current] || TRANSLATIONS.en;
    switch (errType) {
      case 'permission-denied':
        return { type: 'mic-denied', message: currentT.micPermissionDenied };
      case 'no-microphone':
      case 'unsupported':
        return { type: 'mic-unavailable', message: currentT.micUnavailable };
      case 'microphone-in-use':
        return { type: 'mic-unavailable', message: currentT.micInUse };
      case 'network-error':
        return { type: 'network-error', message: currentT.micNetworkError };
      case 'language-not-supported': {
        const langObj = LANGUAGE_MAP[langRef.current] || LANGUAGE_MAP.en;
        return {
          type: 'speech-unclear',
          message: currentT.languageUnsupportedSpeech(langObj.label),
        };
      }
      case 'unexpected-stop':
        return { type: 'speech-unclear', message: currentT.micStoppedUnexpectedly };
      default:
        return { type: 'speech-unclear', message: currentT.unclearSpeech };
    }
  }, []);

  const beginVoiceSession = useCallback(
    async ({ useWaveCapture = true } = {}) => {
      const activeLang = langRef.current;
      const currentT = TRANSLATIONS[activeLang] || TRANSLATIONS.en;

      if (!isSpeechRecognitionSupported()) {
        setListeningState(VOICE_STATES.ERROR);
        if (
          navStateRef.current === NAVIGATION_STATES.ACTIVE ||
          navStateRef.current === NAVIGATION_STATES.PAUSED
        ) {
          setVoiceErrorBanner(currentT.browserNoSpeechRec);
        } else {
          setErrorState({ type: 'mic-unavailable', message: currentT.browserNoSpeechRec });
        }
        announce(currentT.browserNoSpeechRec, { urgent: true });
        return;
      }

      const launchSession = async (captureWave) => {
        stopSpeech();
        setErrorState(null);
        setVoiceErrorBanner(null);
        setInterimTranscript('');
        setListeningState('requesting-permission');
        setSrPolite(currentT.listeningStatePermission);

        let waveStarted = false;
        if (captureWave && isMicrophoneCaptureSupported()) {
          waveStarted = await startMicCapture({
            onRequestingPermission: () => {
              setListeningState('requesting-permission');
            },
            onFrequencies: (bars) => {
              setFrequencies(bars);
            },
            onError: (err) => {
              if (err.type === 'permission-denied' || err.type === 'no-microphone') {
                const mapped = mapSpeechErrorToUi(err.type);
                setListeningState(VOICE_STATES.ERROR);
                if (
                  navStateRef.current === NAVIGATION_STATES.ACTIVE ||
                  navStateRef.current === NAVIGATION_STATES.PAUSED
                ) {
                  setVoiceErrorBanner(mapped.message);
                } else {
                  setErrorState(mapped);
                }
                announce(mapped.message, { urgent: true });
              }
            },
          });

          if (!waveStarted && listeningStateRef.current === VOICE_STATES.ERROR) {
            return;
          }
        }

        startListening({
          lang: activeLang,
          onStart: () => {
            setListeningState(VOICE_STATES.LISTENING);
            setSrPolite(currentT.listeningStateListening);
          },
          onInterim: (text) => {
            setInterimTranscript(text);
          },
          onResult: ({ transcript }) => {
            stopMicCapture();
            setFrequencies(EMPTY_FREQUENCIES);
            setListeningState(VOICE_STATES.PROCESSING);
            handleVoiceTranscript(transcript);
          },
          onError: async (err) => {
            if (
              err.type === 'microphone-in-use' &&
              waveStarted &&
              !dualStreamRetriedRef.current
            ) {
              dualStreamRetriedRef.current = true;
              await stopMicCapture();
              setFrequencies(EMPTY_FREQUENCIES);
              await launchSession(false);
              return;
            }

            await stopMicCapture();
            setFrequencies(EMPTY_FREQUENCIES);
            const mapped = mapSpeechErrorToUi(err.type);
            setListeningState(VOICE_STATES.ERROR);

            // Temporary mic errors during active navigation must NEVER pause or exit navigation!
            if (
              navStateRef.current === NAVIGATION_STATES.ACTIVE ||
              navStateRef.current === NAVIGATION_STATES.PAUSED
            ) {
              setVoiceErrorBanner(mapped.message);
            } else {
              setErrorState(mapped);
            }
            announce(mapped.message, { urgent: true });
          },
          onEnd: () => {
            // Mic/recognition ending NEVER changes navigationState
            stopMicCapture();
            setFrequencies(EMPTY_FREQUENCIES);
            if (
              listeningStateRef.current === VOICE_STATES.LISTENING ||
              listeningStateRef.current === VOICE_STATES.PROCESSING
            ) {
              setListeningState(VOICE_STATES.IDLE);
            }
          },
        });
      };

      await launchSession(useWaveCapture);
    },
    [announce, handleVoiceTranscript, mapSpeechErrorToUi]
  );

  const handleMicToggle = useCallback(() => {
    if (
      listeningStateRef.current === VOICE_STATES.LISTENING ||
      listeningStateRef.current === 'requesting-permission'
    ) {
      setListeningState(VOICE_STATES.PROCESSING);
      stopListening({ graceful: true });
      stopMicCapture();
      setFrequencies(EMPTY_FREQUENCIES);
      return;
    }

    dualStreamRetriedRef.current = false;
    beginVoiceSession({ useWaveCapture: true });
  }, [beginVoiceSession]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!setupCompleteRef.current || showHelpRef.current) return;
      const tag = e.target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (isTyping) return;

      if (e.key === 'm' || e.key === 'M' || (e.code === 'Space' && tag !== 'button')) {
        e.preventDefault();
        if (
          flowStepRef.current !== 'searching' &&
          flowStepRef.current !== 'checking-gps' &&
          flowStepRef.current !== 'routing'
        ) {
          handleMicToggle();
        }
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        stopSpeech();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleMicToggle]);

  const handleStartNewJourney = () => {
    setRoute(null);
    setCandidateList([]);
    setCandidateIndex(0);
    setCurrentStepIndex(0);
    setIsManualOrigin(false);
    awaitingManualStartRef.current = false;
    setGpsWarning(null);
    setVoiceErrorBanner(null);
    setGpsDetectedInFlow(false);
    approachingAnnouncedRef.current = false;
    setNavigationState(NAVIGATION_STATES.NOT_STARTED);
    setFlowStep('idle');
    setListeningState(VOICE_STATES.IDLE);
    announce(t.welcomeGreeting);
    setTimeout(() => {
      micBtnRef.current?.focus();
    }, 80);
  };

  const candidateDistanceText =
    candidateDestination && candidateDestination.distanceMeters !== null
      ? formatDistance(candidateDestination.distanceMeters, lang)
      : '';

  const renderActiveScreen = () => {
    // Screen 1: Welcome & Language
    if (!setupComplete) {
      return (
        <WelcomeLanguageScreen
          t={t}
          selectedLang={lang}
          hasNativeVoice={hasNativeVoice}
          onSelectLanguage={handleLanguageCardClick}
          onContinue={handleLanguageContinue}
        />
      );
    }

    // Screen 10: Voice Command Help
    if (showHelp) {
      const isNavSession =
        navigationState === NAVIGATION_STATES.ACTIVE ||
        navigationState === NAVIGATION_STATES.PAUSED;
      return (
        <HelpScreen
          onReadAllAloud={() =>
            announce(isNavSession ? t.helpNavResponse : t.helpGlobalResponse)
          }
          onClose={() => {
            setShowHelp(false);
            setTimeout(() => micBtnRef.current?.focus(), 60);
          }}
        />
      );
    }

    // Screen 11: Permission & Error States (preserving saved destination when GPS or routing fails)
    if (errorState) {
      return (
        <ErrorStateScreen
          t={t}
          errorType={errorState.type}
          errorMessage={errorState.message}
          savedDestination={candidateDestination}
          speechRecSupported={speechRecSupported}
          isListening={listeningState === VOICE_STATES.LISTENING}
          onRetryMic={() => {
            setErrorState(null);
            awaitingManualStartRef.current = false;
            dualStreamRetriedRef.current = false;
            beginVoiceSession({ useWaveCapture: true });
          }}
          onRetryGps={() => {
            if (candidateDestination) {
              confirmAndStartNavigation(candidateDestination);
            } else {
              setErrorState(null);
            }
          }}
          onRetryRoute={() => {
            if (!candidateDestination) {
              setErrorState(null);
              return;
            }
            if (isManualOrigin && lastManualStartQueryRef.current) {
              startFromManualOrigin(lastManualStartQueryRef.current);
            } else {
              confirmAndStartNavigation(candidateDestination);
            }
          }}
          onSpeakStartLocation={() => {
            awaitingManualStartRef.current = true;
            dualStreamRetriedRef.current = false;
            beginVoiceSession({ useWaveCapture: true });
          }}
          onSubmitStartLocation={(startQuery) => {
            awaitingManualStartRef.current = false;
            startFromManualOrigin(startQuery);
          }}
          onRetryNetwork={() => {
            if (lastFailedOpRef.current === 'manual-start' && lastManualStartQueryRef.current) {
              startFromManualOrigin(lastManualStartQueryRef.current);
            } else if (lastTranscript) {
              executeDestinationSearch(lastTranscript);
            } else {
              setErrorState(null);
            }
          }}
          onDismiss={() => {
            setErrorState(null);
            awaitingManualStartRef.current = false;
            setFlowStep('idle');
            setNavigationState(NAVIGATION_STATES.NOT_STARTED);
            setListeningState(VOICE_STATES.IDLE);
            setTimeout(() => micBtnRef.current?.focus(), 60);
          }}
          onTextSearch={(query) => {
            setLastTranscript(query);
            executeDestinationSearch(query);
          }}
        />
      );
    }

    // Screen 6: Location Detection & Route Calculation
    if (flowStep === 'checking-gps' || flowStep === 'routing') {
      return (
        <LocationDetectionScreen
          phase={flowStep}
          gpsDetected={gpsDetectedInFlow}
          gpsProgress={gpsProgress}
          detectedAccuracy={realPosition?.accuracy}
          onCancel={() => stopNavigation()}
        />
      );
    }

    // Screen 5: Destination Confirmation
    if (flowStep === 'confirming' && candidateDestination) {
      return (
        <ConfirmationScreen
          t={t}
          candidateDestination={candidateDestination}
          candidateDistanceText={candidateDistanceText}
          isListening={listeningState === VOICE_STATES.LISTENING}
          onConfirmYes={() => confirmAndStartNavigation(candidateDestination)}
          onConfirmNo={handleRejectCandidate}
          onMicToggle={handleMicToggle}
        />
      );
    }

    // Screens 7, 8 & 9: Navigation in Progress, Explicitly Paused, Arrival
    if (
      navigationState === NAVIGATION_STATES.ACTIVE ||
      navigationState === NAVIGATION_STATES.PAUSED ||
      navigationState === NAVIGATION_STATES.ARRIVED
    ) {
      return (
        <NavigationScreens
          t={t}
          lang={lang}
          navigationState={navigationState}
          listeningState={listeningState}
          isSpeaking={isSpeaking}
          frequencies={frequencies}
          interimTranscript={interimTranscript}
          lastTranscript={lastTranscript}
          destination={candidateDestination}
          position={realPosition}
          route={route}
          currentStepIndex={currentStepIndex}
          remainingDistanceMeters={navMetrics.remainingDistanceMeters}
          remainingDurationSeconds={navMetrics.remainingDurationSeconds}
          distanceToNextStep={navMetrics.distanceToNextStep}
          gpsWarning={gpsWarning}
          voiceErrorBanner={voiceErrorBanner}
          isManualOrigin={isManualOrigin}
          onRepeatDirection={() => runVoiceCommand(NAV_COMMANDS.REPEAT_DIRECTION)}
          onNextStep={() => {
            const steps = route?.steps || [];
            if (currentStepIndex < steps.length - 1) {
              const nextIdx = currentStepIndex + 1;
              setCurrentStepIndex(nextIdx);
              announce(formatStepInstruction(steps[nextIdx], lang));
            }
          }}
          onPrevStep={() => {
            const steps = route?.steps || [];
            if (currentStepIndex > 0) {
              const prevIdx = currentStepIndex - 1;
              setCurrentStepIndex(prevIdx);
              announce(formatStepInstruction(steps[prevIdx], lang));
            }
          }}
          onPauseNavigation={() => runVoiceCommand(NAV_COMMANDS.PAUSE_NAVIGATION)}
          onContinueNavigation={() => runVoiceCommand(NAV_COMMANDS.CONTINUE_NAVIGATION)}
          onStopNavigation={() => stopNavigation()}
          onMicToggle={handleMicToggle}
          onRepeatDestination={() => {
            if (candidateDestination) {
              announce(t.arrivedAnnouncement(candidateDestination.name));
            }
          }}
          onStartNewJourney={handleStartNewJourney}
        />
      );
    }

    // Screens 2, 3 & 4: Home Ready to Listen, Active Listening, Destination Recognition
    return (
      <HomeListeningScreen
        t={t}
        phase={flowStep}
        listeningState={listeningState}
        isSpeaking={isSpeaking}
        frequencies={frequencies}
        interimTranscript={interimTranscript}
        lastTranscript={lastTranscript}
        needsAudioUnlock={needsAudioUnlock}
        micBtnRef={micBtnRef}
        onMicToggle={handleMicToggle}
        onStopListening={() => {
          setListeningState(VOICE_STATES.PROCESSING);
          stopListening({ graceful: true });
          stopMicCapture();
          setFrequencies(EMPTY_FREQUENCIES);
        }}
        onReplayGreeting={() => announce(t.welcomeGreeting)}
        onOpenHelp={() => runVoiceCommand(NAV_COMMANDS.HELP)}
        onOpenLanguage={() => {
          stopSpeech();
          setSetupComplete(false);
        }}
      />
    );
  };

  return (
    <div className="vp-viewport">
      <ScreenReaderAnnouncer politeMessage={srPolite} assertiveMessage={srAssertive} />
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>
      <div className="vp-column">{renderActiveScreen()}</div>
    </div>
  );
}

export default App;
