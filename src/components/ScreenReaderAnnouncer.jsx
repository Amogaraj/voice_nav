import React from 'react';

/**
 * Centralized WCAG 2.2 AA screen-reader announcement region.
 * Renders visually-hidden polite and assertive live regions so NVDA/VoiceOver/TalkBack
 * announce status changes, turns, and errors immediately without page scanning.
 */
export function ScreenReaderAnnouncer({ politeMessage, assertiveMessage }) {
  return (
    <div className="sr-only-announcer">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {politeMessage}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMessage}
      </div>
    </div>
  );
}
