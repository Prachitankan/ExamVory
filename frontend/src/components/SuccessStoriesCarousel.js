'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default React.memo(function SuccessStoriesCarousel({ stories = [] }) {
  const [storyIndex, setStoryIndex] = useState(0);
  const [storyPaused, setStoryPaused] = useState(false);

  useEffect(() => {
    if (storyIndex >= stories.length && stories.length > 0) {
      setStoryIndex(0);
    }
  }, [stories.length, storyIndex]);

  useEffect(() => {
    if (stories.length <= 1 || storyPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      setStoryIndex((prev) => (prev + 1) % stories.length);
    }, 4200);
    return () => clearInterval(t);
  }, [stories.length, storyPaused]);

  if (stories.length === 0) {
    return (
      <div className="clay-card" style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center', padding: '32px 24px' }}>
        <h3 style={{ marginBottom: 6 }}>No Success Stories Published Yet</h3>
        <p style={{ marginBottom: 14, fontSize: '0.92rem' }}>
          Verified candidate journeys will rotate here once published in the database.
        </p>
        <Link href="/stories" className="btn btn-outline btn-sm">Open Success Stories Page</Link>
      </div>
    );
  }

  return (
    <div
      onMouseEnter={() => setStoryPaused(true)}
      onMouseLeave={() => setStoryPaused(false)}
      onFocus={() => setStoryPaused(true)}
      onBlur={() => setStoryPaused(false)}
    >
      <div className="story-stage">
        {stories.map((s, idx) => {
          const total = stories.length;
          const prev = (storyIndex - 1 + total) % total;
          const next = (storyIndex + 1) % total;
          let posClass = '';
          if (idx === storyIndex) posClass = 'is-center';
          else if (total > 1 && idx === prev) posClass = 'is-prev';
          else if (total > 1 && idx === next) posClass = 'is-next';

          return (
            <article
              key={s.id || idx}
              className={`story-slide ${posClass}`}
              aria-hidden={idx !== storyIndex}
              onClick={() => { if (idx !== storyIndex) setStoryIndex(idx); }}
            >
              <div className="story-photo-wrap">
                <div className="story-photo-frame">
                  {s.photoUrl ? (
                    <img src={s.photoUrl} alt={s.candidateName} loading="lazy" className="story-photo-avatar" />
                  ) : (
                    <div className="story-photo-avatar" aria-hidden="true">
                      {s.avatar || (s.candidateName ? s.candidateName.slice(0, 2).toUpperCase() : 'CD')}
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, color: 'var(--ink)' }}>
                    {s.candidateName}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--sap-deep)' }}>
                    {s.designation || s.examName}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {s.rank && <span className="chip is-blue">{s.rank}</span>}
                  {s.score && <span className="chip is-ok">{s.score}</span>}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-meta)' }}>
                  {s.examName}{s.year ? ` · ${s.year}` : ''}
                </div>
                <p style={{ fontSize: '0.94rem', lineHeight: 1.55, color: 'var(--ink-body)', margin: 0 }}>
                  &ldquo;{s.strategy}&rdquo;
                </p>
                {Array.isArray(s.keyAdvice) && s.keyAdvice.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {s.keyAdvice.slice(0, 3).map((tip, ti) => (
                      <span key={ti} className="chip">{tip}</span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {stories.length > 1 && (
        <div className="story-controls">
          <button
            type="button"
            className="story-nav-btn"
            aria-label="Previous story"
            onClick={() => setStoryIndex((prev) => (prev - 1 + stories.length) % stories.length)}
          >
            ←
          </button>
          <div className="story-dots" role="tablist" aria-label="Success stories">
            {stories.map((s, i) => (
              <button
                key={s.id || i}
                type="button"
                aria-label={`Show ${s.candidateName}`}
                className={`story-dot${i === storyIndex ? ' is-active' : ''}`}
                onClick={() => setStoryIndex(i)}
              />
            ))}
          </div>
          <button
            type="button"
            className="story-nav-btn"
            aria-label="Next story"
            onClick={() => setStoryIndex((prev) => (prev + 1) % stories.length)}
          >
            →
          </button>
        </div>
      )}
    </div>
  );
});
