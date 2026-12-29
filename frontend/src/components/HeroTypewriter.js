'use client';

import React, { useState, useEffect } from 'react';

const TYPEWRITER_PHRASES = [
  'High-Precision Mocks',
  'Real Shift Papers',
  'Bilingual CBT Drills',
  'Instant Score Breakdowns',
  'Sectional Speed Sprints',
  'Official Exam Patterns',
  'Verified Answer Keys',
  'Safe-Score Analytics'
];

export default React.memo(function HeroTypewriter() {
  const [typedText, setTypedText] = useState(TYPEWRITER_PHRASES[0]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTypedText(TYPEWRITER_PHRASES[0]);
      return;
    }

    let pi = 0;
    let ci = TYPEWRITER_PHRASES[0].length;
    let deleting = true;
    let timer = null;

    const tick = () => {
      const word = TYPEWRITER_PHRASES[pi];
      if (!deleting) {
        ci += 1;
        setTypedText(word.slice(0, ci));
        if (ci >= word.length) {
          deleting = true;
          timer = setTimeout(tick, 1550);
          return;
        }
        timer = setTimeout(tick, 62 + Math.random() * 28);
      } else {
        ci -= 1;
        setTypedText(word.slice(0, Math.max(0, ci)));
        if (ci <= 0) {
          deleting = false;
          pi = (pi + 1) % TYPEWRITER_PHRASES.length;
          timer = setTimeout(tick, 260);
          return;
        }
        timer = setTimeout(tick, 34);
      }
    };

    timer = setTimeout(tick, 1400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <span className="hero-highlight">
      <span>{typedText}</span>
      <span className="type-caret" aria-hidden="true" />
    </span>
  );
});
