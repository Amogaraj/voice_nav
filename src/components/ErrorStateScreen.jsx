import React, { useEffect, useRef, useState } from 'react';
import { StitchHeader } from './StitchHeader.jsx';

export function ErrorStateScreen({
  t,
  errorType,
  errorMessage,
  savedDestination,
  speechRecSupported,
  isListening,
  onRetryMic,
  onRetryGps,
  onSpeakStartLocation,
  onSubmitStartLocation,
  onRetryNetwork,
  onRetryRoute,
  onDismiss,
  onTextSearch,
}) {
  const headingRef = useRef(null);
  const [showTypedFallback, setShowTypedFallback] = useState(false);
  const [typedQuery, setTypedQuery] = useState('');
  const [manualStartInput, setManualStartInput] = useState('');

  useEffect(() => {
    headingRef.current?.focus();
  }, [errorType]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = typedQuery.trim();
    if (!trimmed) return;
    setTypedQuery('');
    onTextSearch(trimmed);
  };

  const handleManualStartSubmit = (e) => {
    e.preventDefault();
    const trimmed = manualStartInput.trim();
    if (!trimmed) return;
    setManualStartInput('');
    onSubmitStartLocation(trimmed);
  };

  const isGpsIssue = errorType === 'gps-poor-accuracy' || errorType === 'gps-error';
  const showManualStartForm = (isGpsIssue || errorType === 'route-error') && Boolean(savedDestination);
  const shouldShowTypedDestination =
    !isGpsIssue &&
    errorType !== 'route-error' &&
    (showTypedFallback ||
      !speechRecSupported ||
      errorType === 'mic-denied' ||
      errorType === 'mic-unavailable');

  const renderCard = () => {
    if (errorType === 'mic-denied' || errorType === 'mic-unavailable') {
      return (
        <article role="alert" className="vp-alert vp-alert-error">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--error)', fontSize: '28px' }} aria-hidden="true">
              mic_off
            </span>
            <div className="vp-text-block">
              <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                Microphone access needed
              </h2>
              <p className="vp-body-md" style={{ color: 'var(--on-error-container)' }}>
                {errorMessage}
              </p>
            </div>
          </div>
          {speechRecSupported && (
            <button type="button" className="vp-btn vp-btn-primary vp-btn-compact" onClick={onRetryMic}>
              <span>Allow microphone access</span>
            </button>
          )}
        </article>
      );
    }

    if (errorType === 'gps-poor-accuracy') {
      return (
        <article role="alert" className="vp-alert vp-alert-warning" style={{ flexDirection: 'column', gap: 'var(--gutter-md)', padding: 'var(--gutter-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '28px' }} aria-hidden="true">
              gps_not_fixed
            </span>
            <div className="vp-text-block">
              <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                GPS accuracy insufficient
              </h2>
              <p className="vp-body-md" style={{ color: 'var(--on-warning-container)' }}>
                {errorMessage}
              </p>
            </div>
          </div>
          <button type="button" className="vp-btn vp-btn-primary vp-btn-compact" onClick={onRetryGps}>
            <span>Retry high-accuracy GPS</span>
          </button>
        </article>
      );
    }

    if (errorType === 'gps-error') {
      return (
        <article role="alert" className="vp-alert vp-alert-error">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--error)', fontSize: '28px' }} aria-hidden="true">
              location_off
            </span>
            <div className="vp-text-block">
              <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                Location access unavailable
              </h2>
              <p className="vp-body-md" style={{ color: 'var(--on-error-container)' }}>
                {errorMessage}
              </p>
            </div>
          </div>
          <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onRetryGps}>
            <span>Enable location and retry</span>
          </button>
        </article>
      );
    }

    if (errorType === 'route-error') {
      return (
        <article role="alert" className="vp-alert vp-alert-error">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--error)', fontSize: '28px' }} aria-hidden="true">
              directions_off
            </span>
            <div className="vp-text-block">
              <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                Walking route unavailable
              </h2>
              <p className="vp-body-md" style={{ color: 'var(--on-error-container)' }}>
                {errorMessage}
              </p>
            </div>
          </div>
          <button type="button" className="vp-btn vp-btn-primary vp-btn-compact" onClick={onRetryRoute || onRetryGps}>
            <span>Retry walking route</span>
          </button>
        </article>
      );
    }

    if (errorType === 'network-error') {
      return (
        <article role="alert" className="vp-alert vp-alert-warning" style={{ flexDirection: 'column', gap: 'var(--gutter-md)', padding: 'var(--gutter-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '28px' }} aria-hidden="true">
              wifi_off
            </span>
            <div className="vp-text-block">
              <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                No internet connection
              </h2>
              <p className="vp-body-md" style={{ color: 'var(--on-warning-container)' }}>
                {errorMessage}
              </p>
            </div>
          </div>
          <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onRetryNetwork}>
            <span>Check connection and retry</span>
          </button>
        </article>
      );
    }

    return (
      <article role="alert" className="vp-card-elevated" style={{ background: 'var(--surface-container)', padding: 'var(--gutter-lg)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--gutter-sm)' }}>
          <span className="material-symbols-outlined" style={{ color: 'var(--warning)', fontSize: '28px' }} aria-hidden="true">
            hearing_disabled
          </span>
          <div className="vp-text-block">
            <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
              I didn&apos;t catch that
            </h2>
            <p className="vp-body-md">{errorMessage}</p>
          </div>
        </div>
        <button type="button" className="vp-btn vp-btn-primary vp-btn-compact" onClick={onRetryMic}>
          <span>Speak destination again</span>
        </button>
      </article>
    );
  };

  return (
    <>
      <StitchHeader badgeText="Action needed" badgeIcon="error" badgeVariant="error" />

      <main id="main-content" className="vp-main vp-main-top" tabIndex={-1}>
        <section aria-labelledby="error-heading" className="vp-text-block">
          <h1 id="error-heading" ref={headingRef} tabIndex={-1} className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
            {isGpsIssue && savedDestination ? 'Starting location needed' : 'Attention needed'}
          </h1>
          <p className="vp-body-md">
            Each issue is announced aloud with a single clear step to recover.
          </p>
        </section>

        {/* Preserve & display saved destination whenever GPS or routing fails */}
        {(isGpsIssue || errorType === 'route-error') && savedDestination && (
          <div className="vp-alert vp-alert-success" role="status">
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '24px' }} aria-hidden="true">
              place
            </span>
            <div className="vp-text-block" style={{ gap: '2px' }}>
              <span className="vp-label-kicker" style={{ color: 'var(--primary)' }}>
                {t.savedDestinationLabel}
              </span>
              <span className="vp-title-md" style={{ color: 'var(--on-surface)' }}>
                {savedDestination.shortAddress}
              </span>
            </div>
          </div>
        )}

        {renderCard()}

        {/* Voice-accessible manual starting location option when GPS is poor/unavailable */}
        {showManualStartForm && (
          <section className="vp-card-elevated" style={{ background: 'var(--surface-container)', padding: 'var(--gutter-lg)' }} aria-label="Provide starting location">
            <h2 className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
              Tell me your starting location
            </h2>
            <p className="vp-body-md">
              {t.manualStartNotice}
            </p>

            {speechRecSupported && (
              <button
                type="button"
                className="vp-btn vp-btn-secondary vp-btn-compact"
                aria-pressed={isListening}
                onClick={onSpeakStartLocation}
              >
                <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '22px' }} aria-hidden="true">
                  mic
                </span>
                <span>{isListening ? t.micLabelListening : t.speakStartLocationBtn}</span>
              </button>
            )}

            <form className="vp-fallback-form" onSubmit={handleManualStartSubmit}>
              <label htmlFor="manual-start-input" className="vp-body-md" style={{ color: 'var(--on-surface)', fontWeight: 600 }}>
                {t.typeStartLabel}
              </label>
              <input
                id="manual-start-input"
                type="text"
                className="vp-text-input"
                value={manualStartInput}
                onChange={(e) => setManualStartInput(e.target.value)}
                placeholder={t.typeStartPlaceholder}
              />
              <button type="submit" className="vp-btn vp-btn-primary vp-btn-compact" disabled={!manualStartInput.trim()}>
                <span>{t.findRouteFromStartBtn}</span>
              </button>
            </form>
          </section>
        )}

        {shouldShowTypedDestination && (
          <form className="vp-fallback-form" onSubmit={handleSubmit}>
            <label htmlFor="recovery-dest-input" className="vp-body-md" style={{ color: 'var(--on-surface)', fontWeight: 600 }}>
              {t.typeFallbackLabel}
            </label>
            <input
              id="recovery-dest-input"
              type="text"
              className="vp-text-input"
              value={typedQuery}
              onChange={(e) => setTypedQuery(e.target.value)}
              placeholder={t.typeFallbackPlaceholder}
            />
            <button type="submit" className="vp-btn vp-btn-primary vp-btn-compact" disabled={!typedQuery.trim()}>
              <span>{t.searchButton}</span>
            </button>
          </form>
        )}
      </main>

      <footer className="vp-footer">
        {!isGpsIssue && errorType !== 'route-error' && !shouldShowTypedDestination && (
          <button
            type="button"
            className="vp-btn vp-btn-secondary vp-btn-compact"
            onClick={() => setShowTypedFallback(true)}
          >
            <span>{t.typeFallbackToggleBtn}</span>
          </button>
        )}
        <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onDismiss}>
          <span>Return to VoicePath</span>
        </button>
      </footer>
    </>
  );
}
