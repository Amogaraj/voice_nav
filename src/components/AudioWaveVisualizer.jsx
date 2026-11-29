import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

const BAR_INDICES = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 23];

export function AudioWaveVisualizer({ isListening, isSpeaking = false, frequencies = [], compact = false }) {
  const barsRef = useRef([]);
  const quickSettersRef = useRef([]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      quickSettersRef.current = [];
      return undefined;
    }

    quickSettersRef.current = BAR_INDICES.map((_, idx) => {
      const el = barsRef.current[idx];
      if (!el) return null;
      return {
        scaleY: gsap.quickTo(el, 'scaleY', { duration: 0.08, ease: 'power2.out' }),
        opacity: gsap.quickTo(el, 'opacity', { duration: 0.08, ease: 'power2.out' }),
      };
    });

    return () => {
      quickSettersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    BAR_INDICES.forEach((freqIdx, idx) => {
      const el = barsRef.current[idx];
      if (!el) return;
      const amp = isListening ? frequencies[freqIdx] ?? 0.14 : isSpeaking ? 0.35 + ((idx % 3) * 0.18) : 0.16;
      const scaleY = isListening
        ? Math.max(0.22, Math.min(1, 0.22 + amp * 1.15))
        : isSpeaking
          ? Math.max(0.24, Math.min(0.85, amp))
          : 0.18;
      const opacity = isListening ? Math.max(0.55, Math.min(1, 0.55 + amp * 0.6)) : isSpeaking ? 0.8 : 0.35;

      const quick = quickSettersRef.current[idx];
      if (!prefersReducedMotion && quick) {
        quick.scaleY(scaleY);
        quick.opacity(opacity);
      } else {
        el.style.transform = `scaleY(${scaleY})`;
        el.style.opacity = String(opacity);
      }
    });
  }, [frequencies, isListening, isSpeaking]);

  return (
    <div
      className={`vp-eq-strip ${compact ? 'vp-eq-strip-compact' : ''} ${
        isListening ? 'vp-eq-listening' : ''
      }`}
      aria-hidden="true"
    >
      {BAR_INDICES.map((_, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barsRef.current[idx] = el;
          }}
          className="vp-eq-bar"
        />
      ))}
    </div>
  );
}
