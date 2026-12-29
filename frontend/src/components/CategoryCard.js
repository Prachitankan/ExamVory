'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import { notifyNoMock } from './NoMockToast';
import { getPatternSummary } from '../utils/patterns';

const CLAY_CLASSES = ['clay-teal', 'clay-lavender', 'clay-pink', 'clay-ochre', 'clay-peach'];

export default React.memo(function CategoryCard({
  category,
  mockCount = 0,
  loading = false,
  pattern = null,
  colorIndex = 0,
  onNavigate = null
}) {
  const hasMocks = Number(mockCount) > 0;
  const patternSummary = getPatternSummary(pattern, category);
  const [clickedNotice, setClickedNotice] = useState(false);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const handleEmptyCardClick = (e) => {
    e.preventDefault();
    setClickedNotice(true);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setClickedNotice(false), 3200);
    notifyNoMock(category.name, e.currentTarget);
  };

  const hueClass = hasMocks ? CLAY_CLASSES[colorIndex % CLAY_CLASSES.length] : 'is-empty';

  const cardInner = (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
        <span className="clay-mini-ui">{category.group || category.cadre || 'EXAM'}</span>
        <span className="clay-mini-ui">
          {loading && !hasMocks ? 'Checking...' : hasMocks ? `${mockCount} ${mockCount === 1 ? 'mock' : 'mocks'}` : 'No mocks'}
        </span>
      </div>

      <div style={{ display: 'grid', gap: 6, width: '100%' }}>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.3rem',
            fontWeight: 600,
            lineHeight: 1.18,
            color: 'inherit'
          }}
        >
          {category.name}
        </div>
        <div
          className="clay-muted"
          style={{
            fontSize: '0.84rem',
            lineHeight: 1.45,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}
        >
          {category.description}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          fontSize: '0.8rem',
          fontWeight: 600,
          paddingTop: 6
        }}
      >
        <span>
          Full {patternSummary.fullDurationMinutes}m · Sec {patternSummary.sectionalDurationMinutes}m
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {hasMocks ? (
            <>
              Open <ArrowRight size={14} aria-hidden="true" />
            </>
          ) : clickedNotice ? (
            'No mock yet'
          ) : (
            <>
              Soon <Lock size={13} aria-hidden="true" />
            </>
          )}
        </span>
      </div>
    </>
  );

  if (hasMocks) {
    return (
      <Link
        href={`/category/${category.slug}`}
        onClick={onNavigate || undefined}
        className={`clay-box cat-card category-card ${hueClass}`}
      >
        {cardInner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-disabled="true"
      onClick={handleEmptyCardClick}
      className="clay-box cat-card category-card is-empty"
    >
      {cardInner}
    </button>
  );
});
