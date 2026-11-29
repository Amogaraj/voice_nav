import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { StitchHeader } from './StitchHeader.jsx';
import { LiveNavigationMap } from './LiveNavigationMap.jsx';
import { AudioWaveVisualizer } from './AudioWaveVisualizer.jsx';
import {
  formatDistance,
  formatDuration,
  formatStepInstruction,
  NAVIGATION_STATES,
} from '../services/navigationEngine.js';

function getDirectionIcon(step) {
  if (!step) return 'arrow_upward';
  const type = (step.maneuverType || '').toLowerCase();
  const mod = (step.maneuverModifier || '').toLowerCase();
  if (type === 'arrive') return 'flag';
  if (type === 'roundabout' || type === 'rotary') return 'roundabout_right';
  if (mod === 'left' || mod === 'sharp left') return 'turn_left';
  if (mod === 'slight left') return 'turn_slight_left';
  if (mod === 'right' || mod === 'sharp right') return 'turn_right';
  if (mod === 'slight right') return 'turn_slight_right';
  if (mod === 'uturn') return 'u_turn_left';
  return 'arrow_upward';
}

export function NavigationScreens({
  t,
  lang,
  navigationState,
  listeningState,
  isSpeaking,
  frequencies,
  interimTranscript,
  lastTranscript,
  destination,
  position,
  route,
  currentStepIndex,
  remainingDistanceMeters,
  remainingDurationSeconds,
  distanceToNextStep,
  gpsWarning,
  voiceErrorBanner,
  isManualOrigin,
  onRepeatDirection,
  onNextStep,
  onPrevStep,
  onPauseNavigation,
  onContinueNavigation,
  onStopNavigation,
  onMicToggle,
  onRepeatDestination,
  onStartNewJourney,
}) {
  const arrivalHeadingRef = useRef(null);
  const pausedHeadingRef = useRef(null);
  const activeCardRef = useRef(null);
  const [showMap, setShowMap] = useState(true);

  const isListening = listeningState === 'listening';
  const isProcessingSpeech = listeningState === 'processing';
  const isRequestingMic = listeningState === 'requesting-permission';

  useEffect(() => {
    if (navigationState === NAVIGATION_STATES.ARRIVED) arrivalHeadingRef.current?.focus();
  }, [navigationState]);

  useEffect(() => {
    if (navigationState === NAVIGATION_STATES.PAUSED) pausedHeadingRef.current?.focus();
  }, [navigationState]);

  // Subtle GSAP transition on instruction/state change respecting prefers-reduced-motion
  useEffect(() => {
    const el = activeCardRef.current;
    if (!el) return undefined;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const tween = gsap.fromTo(
      el,
      { opacity: 0.82, y: 8 },
      { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
    return () => tween.kill();
  }, [currentStepIndex, navigationState]);

  // Screen 9: Arrival
  if (navigationState === NAVIGATION_STATES.ARRIVED && destination) {
    return (
      <>
        <StitchHeader
          badgeText="Journey complete"
          badgeIcon="check_circle"
          badgeVariant="status"
        />

        <main id="main-content" className="vp-main vp-main-centered" tabIndex={-1}>
          <div aria-hidden="true" style={{ width: '192px', height: '192px' }}>
            <svg viewBox="0 0 160 160" width="192" height="192" fill="none">
              <circle
                cx="80"
                cy="80"
                r="72"
                stroke="#28D7C5"
                strokeOpacity="0.3"
                strokeWidth="2"
                className="arrive-ring"
              />
              <circle cx="80" cy="80" r="52" fill="#003732" stroke="#28D7C5" strokeWidth="2.5" />
              <path
                d="M56 82L72 98L106 62"
                stroke="#28D7C5"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <section className="vp-text-block" style={{ alignItems: 'center' }}>
            <h1 ref={arrivalHeadingRef} tabIndex={-1} className="vp-display-lg" style={{ color: 'var(--primary)' }}>
              {t.arrivalTitle}
            </h1>
            <p className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
              {destination.name}
            </p>
            <p className="vp-body-lg">
              You have reached your destination. Thank you for travelling with VoicePath.
            </p>
          </section>
        </main>

        <footer className="vp-footer">
          <button type="button" className="vp-btn vp-btn-secondary" onClick={onRepeatDestination}>
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '24px' }} aria-hidden="true">
              volume_up
            </span>
            <span>Repeat destination</span>
          </button>

          <button type="button" className="vp-btn vp-btn-primary" onClick={onStartNewJourney}>
            <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
              mic
            </span>
            <span>Start another journey</span>
          </button>
        </footer>
      </>
    );
  }

  // Screen 8: Navigation Paused (ONLY when user explicitly pauses)
  if (navigationState === NAVIGATION_STATES.PAUSED && destination) {
    return (
      <>
        <StitchHeader
          badgeText="Paused"
          badgeIcon="pause_circle"
          badgeVariant="warning"
        />

        <main ref={activeCardRef} id="main-content" className="vp-main" tabIndex={-1}>
          <section className="vp-card-elevated vp-card-warning-border" style={{ alignItems: 'center', textAlign: 'center' }}>
            <div
              aria-hidden="true"
              style={{
                width: '96px',
                height: '96px',
                borderRadius: '9999px',
                background: 'var(--warning-container)',
                border: '2px solid var(--warning)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span
                className="material-symbols-outlined icon-filled"
                style={{ fontSize: '52px', color: 'var(--warning)' }}
              >
                pause
              </span>
            </div>

            <h1 ref={pausedHeadingRef} tabIndex={-1} className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
              Navigation paused
            </h1>

            <p className="vp-body-lg">
              Your route to <span style={{ color: 'var(--on-surface)', fontWeight: 600 }}>{destination.name}</span> is on hold.
            </p>
          </section>

          <div className="vp-alert vp-alert-warning" role="status">
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '24px' }} aria-hidden="true">
              record_voice_over
            </span>
            <span className="vp-body-md" style={{ color: 'var(--on-warning-container)' }}>
              Say “Continue navigation” or tap below when you are ready to walk again.
            </span>
          </div>
        </main>

        <footer className="vp-footer">
          <button type="button" className="vp-btn vp-btn-primary" onClick={onContinueNavigation}>
            <span className="material-symbols-outlined icon-filled" style={{ fontSize: '26px' }} aria-hidden="true">
              play_arrow
            </span>
            <span>{t.cmdContinue}</span>
          </button>

          <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onMicToggle}>
            <span className="material-symbols-outlined" style={{ fontSize: '24px', color: 'var(--primary)' }} aria-hidden="true">
              mic
            </span>
            <span>{isListening ? t.micLabelListening : t.micLabelCommand}</span>
          </button>

          <button type="button" className="vp-btn vp-btn-destructive" onClick={onStopNavigation}>
            <span className="material-symbols-outlined" style={{ fontSize: '26px', color: 'var(--error)' }} aria-hidden="true">
              stop_circle
            </span>
            <span>{t.cmdStop}</span>
          </button>
        </footer>
      </>
    );
  }

  // Screen 7: Live Navigation in Progress
  const steps = route?.steps || [];
  const currentStep = steps[currentStepIndex];
  const nextStep = steps[currentStepIndex + 1];
  const currentInstr = currentStep ? formatStepInstruction(currentStep, lang) : '';
  const nextInstr = nextStep ? formatStepInstruction(nextStep, lang) : t.noNextTurn;

  const totalDist = Math.max(1, route?.totalDistanceMeters || 1);
  const completedDist = Math.max(0, totalDist - (remainingDistanceMeters ?? totalDist));
  const progressPct = Math.max(0, Math.min(100, Math.round((completedDist / totalDist) * 100)));
  const nextTurnDistDisplay =
    distanceToNextStep > 0
      ? formatDistance(distanceToNextStep, lang)
      : formatDistance(remainingDistanceMeters, lang);
  const remainingDistDisplay = formatDistance(remainingDistanceMeters, lang);
  const remainingEtaDisplay =
    route?.totalDurationSeconds > 0 ? formatDuration(remainingDurationSeconds, lang) : null;
  const gpsAccuracyText = isManualOrigin
    ? 'Manual start'
    : typeof position?.accuracy === 'number'
      ? `±${Math.round(position.accuracy)} m`
      : 'Waiting...';

  const getHeaderBadge = () => {
    if (isListening) return { text: 'Listening', icon: 'mic', variant: 'status' };
    if (isProcessingSpeech) return { text: 'Recognizing command', icon: 'hearing', variant: 'status' };
    if (isRequestingMic) return { text: 'Requesting mic', icon: 'mic', variant: 'warning' };
    if (listeningState === 'error') return { text: 'Microphone error', icon: 'mic_off', variant: 'error' };
    if (isSpeaking) return { text: 'Speaking response', icon: 'volume_up', variant: 'status' };
    if (gpsWarning) return { text: 'GPS warning', icon: 'location_off', variant: 'warning' };
    return { text: 'Guiding', icon: 'volume_up', variant: 'status' };
  };

  const badge = getHeaderBadge();

  return (
    <>
      <StitchHeader
        title={destination?.name || 'VoicePath'}
        titleIcon="near_me"
        isDestinationTitle
        badgeText={badge.text}
        badgeIcon={badge.icon}
        badgeVariant={badge.variant}
      />

      {/* Journey Progress Bar */}
      <section aria-label="Journey progress" className="vp-progress-section">
        <div className="vp-progress-meta">
          <span className="vp-body-md" style={{ fontWeight: 600 }}>
            Journey progress
          </span>
          <span className="vp-body-md" style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)', fontWeight: 600 }}>
            {progressPct}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${progressPct} percent of walking route completed`}
          className="vp-progress-track"
        >
          <div className="vp-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </section>

      <main id="main-content" className="vp-main" style={{ gap: 'var(--gutter-md)' }} tabIndex={-1}>
        {isManualOrigin && (
          <div className="vp-alert vp-alert-warning" role="status">
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '24px' }} aria-hidden="true">
              info
            </span>
            <span className="vp-body-md" style={{ color: 'var(--on-warning-container)' }}>
              {t.manualStartNotice}
            </span>
          </div>
        )}

        {gpsWarning && (
          <div className="vp-alert vp-alert-warning" role="alert">
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '24px' }} aria-hidden="true">
              location_off
            </span>
            <span className="vp-body-md" style={{ color: 'var(--on-warning-container)' }}>
              {gpsWarning}
            </span>
          </div>
        )}

        {voiceErrorBanner && (
          <div className="vp-alert vp-alert-info" role="status">
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '22px' }} aria-hidden="true">
              hearing_disabled
            </span>
            <span className="vp-body-md">{voiceErrorBanner}</span>
          </div>
        )}

        {/* Inline Live Voice Command Listener Feedback */}
        {(isListening || isProcessingSpeech || isRequestingMic) && (
          <section className="vp-voice-command-live" aria-label="Voice command listening status">
            <div className="vp-voice-live-header">
              <span className="vp-label-kicker" style={{ color: 'var(--primary)' }}>
                {isRequestingMic
                  ? 'Requesting microphone permission...'
                  : isProcessingSpeech
                    ? 'Recognizing command...'
                    : 'Microphone active — speak a command'}
              </span>
            </div>
            <AudioWaveVisualizer isListening={isListening} frequencies={frequencies} compact />
            {(interimTranscript || lastTranscript) && (
              <p className="vp-body-md" style={{ color: 'var(--on-surface)', marginTop: '4px' }}>
                “{interimTranscript || lastTranscript}”
              </p>
            )}
          </section>
        )}

        {/* Primary Instruction Focal Card */}
        <section
          ref={activeCardRef}
          aria-label="Current walking instruction"
          className="vp-card-elevated vp-card-primary-border"
          style={{ alignItems: 'center', textAlign: 'center', padding: 'var(--gutter-lg)' }}
        >
          <div className="vp-direction-badge" aria-hidden="true">
            <span className="material-symbols-outlined icon-filled" style={{ fontSize: '58px' }}>
              {getDirectionIcon(currentStep)}
            </span>
          </div>

          <h1 className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
            {currentInstr}
          </h1>

          {nextTurnDistDisplay && <p className="vp-mono-metric">{nextTurnDistDisplay}</p>}

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--on-surface-variant)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '18px' }} aria-hidden="true">
              record_voice_over
            </span>
            <span className="vp-body-md">Spoken aloud automatically</span>
          </div>
        </section>

        {/* Real Route & GPS Metrics Strip */}
        <div className="vp-metrics-strip" role="region" aria-label="Route and GPS metrics">
          <div className="vp-metric-pill">
            <span className="vp-label-kicker">Remaining</span>
            <strong className="vp-metric-mono">{remainingDistDisplay}</strong>
          </div>
          {remainingEtaDisplay && (
            <div className="vp-metric-pill">
              <span className="vp-label-kicker">Est. time</span>
              <strong className="vp-metric-mono">{remainingEtaDisplay}</strong>
            </div>
          )}
          <div className="vp-metric-pill">
            <span className="vp-label-kicker">GPS accuracy</span>
            <strong className="vp-metric-mono">{gpsAccuracyText}</strong>
          </div>
        </div>

        {/* Next Turn Preview */}
        <article aria-label="Next instruction" className="vp-card-filled">
          <div className="vp-next-icon-box" aria-hidden="true">
            <span className="material-symbols-outlined" style={{ fontSize: '28px', color: 'var(--on-surface)' }}>
              {getDirectionIcon(nextStep)}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <span className="vp-label-kicker">Next instruction</span>
            <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
              {nextInstr}
            </h2>
          </div>
        </article>

        {/* Interactive Live OpenStreetMap (optional for screen-reader users) */}
        <section aria-label="Live route map">
          <button
            type="button"
            className="vp-map-toggle-btn"
            aria-expanded={showMap}
            onClick={() => setShowMap((prev) => !prev)}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px', color: 'var(--primary)' }} aria-hidden="true">
              map
            </span>
            <span>{showMap ? 'Hide interactive map' : 'Show interactive map'}</span>
          </button>

          {showMap && (
            <LiveNavigationMap
              position={position}
              destination={destination}
              route={route}
            />
          )}
        </section>
      </main>

      <footer className="vp-footer">
        <button type="button" className="vp-btn vp-btn-primary" onClick={onRepeatDirection}>
          <span className="material-symbols-outlined" style={{ fontSize: '26px' }} aria-hidden="true">
            replay
          </span>
          <span>{t.cmdRepeat}</span>
        </button>

        {isManualOrigin && steps.length > 1 && (
          <div className="vp-footer-split">
            <button
              type="button"
              className="vp-btn vp-btn-secondary vp-btn-compact"
              disabled={currentStepIndex === 0}
              onClick={onPrevStep}
            >
              <span>{t.prevStepBtn}</span>
            </button>
            <button
              type="button"
              className="vp-btn vp-btn-secondary vp-btn-compact"
              disabled={currentStepIndex >= steps.length - 1}
              onClick={onNextStep}
            >
              <span>{t.nextStepBtn}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className={`vp-btn ${isListening ? 'vp-btn-primary' : 'vp-btn-secondary'} vp-btn-compact`}
          aria-pressed={isListening}
          onClick={onMicToggle}
        >
          <span
            className="material-symbols-outlined"
            style={{ fontSize: '24px', color: isListening ? 'var(--on-primary)' : 'var(--primary)' }}
            aria-hidden="true"
          >
            mic
          </span>
          <span>{isListening ? t.micLabelListening : 'Voice command'}</span>
        </button>

        <div className="vp-footer-split">
          <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onPauseNavigation}>
            <span className="material-symbols-outlined" style={{ fontSize: '22px', color: 'var(--warning)' }} aria-hidden="true">
              pause_circle
            </span>
            <span>Pause</span>
          </button>

          <button type="button" className="vp-btn vp-btn-destructive vp-btn-compact" onClick={onStopNavigation}>
            <span className="material-symbols-outlined" style={{ fontSize: '22px', color: 'var(--error)' }} aria-hidden="true">
              stop_circle
            </span>
            <span>Stop</span>
          </button>
        </div>
      </footer>
    </>
  );
}
