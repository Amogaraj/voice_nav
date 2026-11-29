import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { StitchHeader } from './StitchHeader.jsx';

export function LocationDetectionScreen({ phase, gpsDetected, gpsProgress, detectedAccuracy, onCancel }) {
  const headingRef = useRef(null);
  const mainRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
    const el = mainRef.current;
    if (!el) return undefined;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return undefined;

    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
    return () => tween.kill();
  }, [phase]);

  const isRouting = phase === 'routing';
  const readingAccuracy =
    typeof gpsProgress?.accuracy === 'number' ? `±${Math.round(gpsProgress.accuracy)} m` : null;

  return (
    <>
      <StitchHeader
        badgeText={gpsDetected ? 'GPS ready' : 'Refining GPS'}
        badgeIcon="my_location"
        badgeVariant="status"
      />

      <main ref={mainRef} id="main-content" className="vp-main vp-main-centered" tabIndex={-1}>
        <div aria-hidden="true" style={{ width: '192px', height: '192px' }}>
          <svg viewBox="0 0 160 160" width="192" height="192" fill="none">
            <circle cx="80" cy="80" r="68" stroke="#183149" strokeWidth="2" />
            <circle
              cx="80"
              cy="80"
              r="46"
              stroke="#28D7C5"
              strokeOpacity="0.35"
              strokeWidth="2"
              className="gps-ping"
            />
            <circle cx="80" cy="80" r="32" fill="#102235" stroke="#28D7C5" strokeWidth="2.5" />
            <circle cx="80" cy="80" r="10" fill="#28D7C5" />
            <line x1="80" y1="8" x2="80" y2="24" stroke="#A8BBCB" strokeWidth="2" strokeLinecap="round" />
            <line x1="80" y1="136" x2="80" y2="152" stroke="#A8BBCB" strokeWidth="2" strokeLinecap="round" />
            <line x1="8" y1="80" x2="24" y2="80" stroke="#A8BBCB" strokeWidth="2" strokeLinecap="round" />
            <line x1="136" y1="80" x2="152" y2="80" stroke="#A8BBCB" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <section className="vp-text-block" style={{ alignItems: 'center' }}>
          <h1 ref={headingRef} tabIndex={-1} className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
            {isRouting ? 'Calculating your walking route...' : 'Acquiring reliable GPS location...'}
          </h1>
          <p className="vp-body-lg">
            {isRouting
              ? 'Generating turn-by-turn pedestrian directions.'
              : readingAccuracy
                ? `Waiting for a high-accuracy GPS fix (current reading: ${readingAccuracy}).`
                : 'Please wait while I check your device location.'}
          </p>
        </section>

        {gpsDetected && (
          <div className="vp-alert vp-alert-success" role="status">
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '24px' }} aria-hidden="true">
              check_circle
            </span>
            <span className="vp-body-md" style={{ color: 'var(--on-primary-container)' }}>
              Your location has been detected
              {typeof detectedAccuracy === 'number' ? ` (±${Math.round(detectedAccuracy)} m).` : '.'}
            </span>
          </div>
        )}
      </main>

      <footer className="vp-footer">
        <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onCancel}>
          <span className="material-symbols-outlined" style={{ fontSize: '22px', color: 'var(--on-surface-variant)' }} aria-hidden="true">
            close
          </span>
          <span>Cancel navigation</span>
        </button>
      </footer>
    </>
  );
}
