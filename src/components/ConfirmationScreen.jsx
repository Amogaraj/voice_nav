import React, { useEffect, useRef } from 'react';
import { StitchHeader } from './StitchHeader.jsx';

export function ConfirmationScreen({
  t,
  candidateDestination,
  candidateDistanceText,
  onConfirmYes,
  onConfirmNo,
  onMicToggle,
  isListening,
}) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [candidateDestination]);

  if (!candidateDestination) return null;

  return (
    <>
      <StitchHeader
        badgeText={isListening ? 'Listening...' : 'Say Yes or No'}
        badgeIcon="mic"
        badgeVariant="status"
      />

      <main id="main-content" className="vp-main" tabIndex={-1}>
        <section aria-labelledby="confirm-prompt" className="vp-text-block" style={{ gap: 'var(--gutter-md)' }}>
          <p id="confirm-prompt" className="vp-title-lg" style={{ color: 'var(--on-surface-variant)' }}>
            I heard you say...
          </p>

          <article className="vp-card-elevated">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--gutter-sm)', color: 'var(--primary)' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">
                place
              </span>
              <span className="vp-label-kicker" style={{ color: 'var(--primary)' }}>
                Destination
              </span>
            </div>

            <h1
              ref={headingRef}
              tabIndex={-1}
              className="vp-display-md"
              style={{ color: 'var(--on-surface)' }}
            >
              {candidateDestination.shortAddress}
            </h1>

            {candidateDistanceText && (
              <p className="vp-mono-metric" style={{ fontSize: '20px', lineHeight: '28px' }}>
                {candidateDistanceText}
              </p>
            )}

            <p className="vp-body-lg">
              Is this the correct destination?
            </p>
          </article>
        </section>

        <div className="vp-alert vp-alert-info" role="note">
          <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '22px' }} aria-hidden="true">
            record_voice_over
          </span>
          <p className="vp-body-md">
            You can say <span style={{ color: 'var(--on-surface)', fontWeight: 600 }}>“Yes”</span> to start or{' '}
            <span style={{ color: 'var(--on-surface)', fontWeight: 600 }}>“No”</span> to try again.
          </p>
        </div>
      </main>

      <footer className="vp-footer">
        <button type="button" className="vp-btn vp-btn-primary" onClick={onConfirmYes}>
          <span className="material-symbols-outlined icon-filled" style={{ fontSize: '26px' }} aria-hidden="true">
            check_circle
          </span>
          <span>{t.confirmFoundYesBtn}</span>
        </button>

        <button type="button" className="vp-btn vp-btn-secondary" onClick={onConfirmNo}>
          <span className="material-symbols-outlined" style={{ fontSize: '24px', color: 'var(--primary)' }} aria-hidden="true">
            refresh
          </span>
          <span>{t.confirmFoundNoBtn}</span>
        </button>

        <button type="button" className="vp-text-link-btn" onClick={onMicToggle}>
          {isListening ? t.micLabelListening : t.micLabelConfirm}
        </button>
      </footer>
    </>
  );
}
