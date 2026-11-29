import React from 'react';
import { StitchHeader } from './StitchHeader.jsx';
import { AudioWaveVisualizer } from './AudioWaveVisualizer.jsx';

export function HomeListeningScreen({
  t,
  phase,
  listeningState,
  isSpeaking,
  frequencies,
  interimTranscript,
  lastTranscript,
  needsAudioUnlock,
  micBtnRef,
  onMicToggle,
  onStopListening,
  onReplayGreeting,
  onOpenHelp,
  onOpenLanguage,
}) {
  const isListening = listeningState === 'listening';
  const isRequestingPerm = listeningState === 'requesting-permission';
  const isRecognizing =
    Boolean(interimTranscript) ||
    listeningState === 'processing' ||
    phase === 'searching';

  // Screen 4: Destination Recognition
  if (isRecognizing) {
    const shownSpeech = interimTranscript || lastTranscript || '...';
    return (
      <>
        <StitchHeader badgeText="Recognizing" badgeIcon="hearing" badgeVariant="status" />

        <main id="main-content" className="vp-main" tabIndex={-1}>
          <section className="vp-text-block">
            <p className="vp-title-lg" style={{ color: 'var(--primary)' }}>
              {phase === 'searching' ? t.statusSearching : 'Processing speech'}
            </p>
            <article className="vp-card-elevated vp-card-primary-border">
              <span className="vp-label-kicker">Recognized speech</span>
              <h1 className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
                “{shownSpeech}”
              </h1>
            </article>
          </section>

          <AudioWaveVisualizer isListening={isListening} frequencies={frequencies} />

          <p className="vp-body-lg" style={{ textAlign: 'center' }}>
            {t.listeningStateProcessing}
          </p>
        </main>

        <footer className="vp-footer">
          <button
            type="button"
            className="vp-btn vp-btn-destructive"
            onClick={onStopListening}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontSize: '24px', color: 'var(--error)' }}
              aria-hidden="true"
            >
              stop_circle
            </span>
            <span>Stop listening</span>
          </button>
        </footer>
      </>
    );
  }

  // Screen 3: Active Listening
  if (isListening || isRequestingPerm) {
    return (
      <>
        <StitchHeader
          badgeText={isRequestingPerm ? 'Requesting mic' : 'Mic active'}
          badgeIcon="mic"
          badgeVariant={isRequestingPerm ? 'warning' : 'status'}
        />

        <main id="main-content" className="vp-main vp-main-centered" tabIndex={-1}>
          <div className="vp-text-block" style={{ alignItems: 'center' }}>
            <h1 className="vp-display-lg" style={{ color: 'var(--primary)' }}>
              {isRequestingPerm ? t.statusRequestingMic : 'Listening...'}
            </h1>
            <p className="vp-body-lg" style={{ color: 'var(--on-surface)', maxWidth: '20rem' }}>
              {isRequestingPerm
                ? t.listeningStatePermission
                : "I'm listening. Tell me your destination."}
            </p>
          </div>

          <div className="vp-mic-stage" aria-hidden="true">
            <div className="vp-wave-1" />
            <div className="vp-wave-2" />
            <div className="vp-wave-3" />
            <div className="vp-mic-circle vp-mic-circle-active">
              <span className="material-symbols-outlined icon-filled" style={{ fontSize: '60px' }}>
                mic
              </span>
            </div>
          </div>

          <AudioWaveVisualizer isListening={isListening} frequencies={frequencies} />
        </main>

        <footer className="vp-footer">
          <button
            type="button"
            className="vp-btn vp-btn-destructive"
            onClick={onStopListening}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontSize: '24px', color: 'var(--error)' }}
              aria-hidden="true"
            >
              stop_circle
            </span>
            <span>Stop listening</span>
          </button>
        </footer>
      </>
    );
  }

  // Screen 2: Home Ready to Listen
  return (
    <>
      <StitchHeader
        badgeText={isSpeaking ? 'Speaking response' : 'Ready to listen'}
        badgeIcon={isSpeaking ? 'volume_up' : 'graphic_eq'}
        badgeVariant="status"
      />

      <main id="main-content" className="vp-main vp-main-centered" tabIndex={-1}>
        <section aria-labelledby="home-greeting" className="vp-text-block">
          <h1 id="home-greeting" className="vp-display-lg" style={{ color: 'var(--on-surface)' }}>
            {t.whereWouldYouGo}
          </h1>
          <p className="vp-body-lg">
            Just speak your destination. I&apos;ll guide you.
          </p>
        </section>

        {needsAudioUnlock && (
          <button
            type="button"
            className="vp-btn vp-btn-secondary vp-btn-compact"
            onClick={onReplayGreeting}
          >
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)' }} aria-hidden="true">
              volume_up
            </span>
            <span>{t.hearWelcomeBtn}</span>
          </button>
        )}

        <section aria-label="Voice input control" className="vp-text-block" style={{ alignItems: 'center', gap: 'var(--gutter-lg)' }}>
          <div className="vp-mic-stage">
            <div className="vp-ring-idle-outer" aria-hidden="true" />
            <div className="vp-ring-idle-inner" aria-hidden="true" />
            <button
              ref={micBtnRef}
              type="button"
              className="vp-mic-circle"
              aria-label="Speak your destination. Tap to start listening."
              onClick={onMicToggle}
            >
              <span className="material-symbols-outlined icon-filled" style={{ fontSize: '56px' }} aria-hidden="true">
                mic
              </span>
            </button>
          </div>

          <div className="vp-text-block" style={{ alignItems: 'center' }}>
            <p className="vp-headline-md" style={{ color: 'var(--primary)' }}>
              {isSpeaking ? 'Speaking response' : 'Ready to listen'}
            </p>
            <p className="vp-body-md" style={{ maxWidth: '20rem' }}>
              Tap the microphone and speak your destination.
            </p>
          </div>
        </section>
      </main>

      <footer className="vp-footer">
        <p className="vp-body-md" style={{ textAlign: 'center' }}>
          Say <span style={{ color: 'var(--on-surface)', fontWeight: 600 }}>“Help”</span> anytime for voice commands.
        </p>
        <div className="vp-utility-row">
          <button type="button" className="vp-text-link-btn" onClick={onOpenHelp}>
            {t.cmdHelp}
          </button>
          <button type="button" className="vp-text-link-btn" onClick={onOpenLanguage}>
            {t.changeLanguageBtn}
          </button>
          <button type="button" className="vp-text-link-btn" onClick={onReplayGreeting}>
            {t.hearWelcomeBtn}
          </button>
        </div>
        <p className="vp-safety-note">{t.safetyMessage}</p>
      </footer>
    </>
  );
}
