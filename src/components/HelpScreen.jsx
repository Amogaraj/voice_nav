import React, { useEffect, useRef } from 'react';
import { StitchHeader } from './StitchHeader.jsx';

const COMMAND_EXAMPLES = [
  '“Where am I?”',
  '“Repeat direction.”',
  '“How far is the next turn?”',
  '“How far is my destination?”',
  '“Stop navigation.”',
  '“Continue navigation.”',
  '“Help.”',
];

export function HelpScreen({ onReadAllAloud, onClose }) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <StitchHeader onClose={onClose} closeLabel="Close voice command help" />

      <main id="main-content" className="vp-main vp-main-top" tabIndex={-1}>
        <section aria-labelledby="help-heading" className="vp-text-block">
          <h1 id="help-heading" ref={headingRef} tabIndex={-1} className="vp-display-md" style={{ color: 'var(--on-surface)' }}>
            Voice commands you can say
          </h1>
          <p className="vp-body-lg">
            Speak any of these phrases naturally at any time.
          </p>
        </section>

        <ul aria-label="Voice command examples" className="vp-command-list">
          {COMMAND_EXAMPLES.map((phrase) => (
            <li key={phrase} className="vp-command-item">
              <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '24px' }} aria-hidden="true">
                record_voice_over
              </span>
              <span className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                {phrase}
              </span>
            </li>
          ))}
        </ul>
      </main>

      <footer className="vp-footer">
        <button type="button" className="vp-btn vp-btn-primary" onClick={onReadAllAloud}>
          <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
            volume_up
          </span>
          <span>Read all commands aloud</span>
        </button>

        <button type="button" className="vp-btn vp-btn-secondary vp-btn-compact" onClick={onClose}>
          <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '22px' }} aria-hidden="true">
            arrow_back
          </span>
          <span>Return to VoicePath</span>
        </button>
      </footer>
    </>
  );
}
