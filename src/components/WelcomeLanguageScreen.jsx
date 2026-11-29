import React, { useEffect, useRef } from 'react';
import { LANGUAGES } from '../i18n/translations.js';
import { StitchHeader } from './StitchHeader.jsx';

export function WelcomeLanguageScreen({
  t,
  selectedLang,
  onSelectLanguage,
  onContinue,
  hasNativeVoice,
}) {
  const headingRef = useRef(null);
  const selectedLangObj = LANGUAGES.find((l) => l.code === selectedLang) || LANGUAGES[0];

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <>
      <StitchHeader badgeText="Audio on" badgeIcon="volume_up" badgeVariant="status" />

      <main id="main-content" className="vp-main" tabIndex={-1}>
        <section aria-labelledby="welcome-heading" className="vp-text-block">
          <h1 id="welcome-heading" ref={headingRef} tabIndex={-1} className="vp-display-md">
            {t.setupTitle}
          </h1>
          <p className="vp-body-lg">
            {t.setupSubtitle}
          </p>
        </section>

        <section aria-labelledby="language-heading" className="vp-text-block">
          <h2 id="language-heading" className="vp-title-md" style={{ color: 'var(--on-surface-variant)' }}>
            {t.languageSection}
          </h2>

          <div role="radiogroup" aria-labelledby="language-heading" className="vp-radio-list">
            {LANGUAGES.map((langItem) => {
              const isSelected = langItem.code === selectedLang;
              return (
                <button
                  key={langItem.code}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  lang={langItem.code}
                  className={`vp-radio-card ${isSelected ? 'vp-radio-card-selected' : ''}`}
                  onClick={() => onSelectLanguage(langItem.code)}
                >
                  <div className="vp-radio-label-row">
                    <span className="vp-headline-sm" style={{ color: 'var(--on-surface)' }}>
                      {langItem.nativeLabel}
                    </span>
                    <span
                      className="vp-body-md"
                      style={{
                        color: isSelected ? 'var(--on-primary-container)' : 'var(--on-surface-variant)',
                      }}
                    >
                      {isSelected ? 'Selected' : langItem.label}
                    </span>
                  </div>
                  <span
                    className={`material-symbols-outlined ${isSelected ? 'icon-filled' : ''}`}
                    style={{
                      fontSize: '28px',
                      color: isSelected ? 'var(--primary)' : 'var(--on-surface-variant)',
                    }}
                    aria-hidden="true"
                  >
                    {isSelected ? 'check_circle' : 'radio_button_unchecked'}
                  </span>
                </button>
              );
            })}
          </div>

          {!hasNativeVoice && (
            <p className="vp-alert vp-alert-warning" role="status">
              <span className="material-symbols-outlined" aria-hidden="true">warning</span>
              <span className="vp-body-md">{t.languageUnsupportedSpeech(selectedLangObj.label)}</span>
            </p>
          )}
        </section>
      </main>

      <footer className="vp-footer">
        <button
          type="button"
          className="vp-btn vp-btn-primary"
          onClick={() => onContinue(selectedLang)}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
            arrow_forward
          </span>
          <span>Continue in {selectedLangObj.label}</span>
        </button>
        <p className="vp-body-md" style={{ textAlign: 'center' }}>
          Your preference is saved automatically.
        </p>
      </footer>
    </>
  );
}
