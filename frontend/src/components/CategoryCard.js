'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  FileSpreadsheet,
  GraduationCap,
  Baby,
  HeartHandshake,
  ShieldAlert,
  BarChart3,
  Users2,
  Landmark,
  Activity,
  Briefcase,
  ArrowRight,
  BookOpenCheck,
  Timer,
  Zap,
  Lock
} from 'lucide-react';
import { notifyNoMock } from './NoMockToast';
import { getPatternSummary } from '../utils/patterns';

const ICON_MAP = {
  ShieldCheck,
  FileSpreadsheet,
  GraduationCap,
  BookOpenCheck,
  Baby,
  HeartHandshake,
  ShieldAlert,
  BarChart3,
  Users2,
  Landmark,
  Activity,
  Briefcase
};

export default function CategoryCard({ category, mockCount = 0, loading = false, pattern = null }) {
  const IconComponent = ICON_MAP[category.icon] || ShieldCheck;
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

  const cardInner = (
    <>
      {/* Top ambient accent */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: hasMocks
            ? `linear-gradient(90deg, transparent, ${category.accentColor}, transparent)`
            : 'linear-gradient(90deg, transparent, #cbd5e1, transparent)',
          opacity: hasMocks ? 0.85 : 0.65
        }}
      />

      <div style={{ width: '100%' }}>
        {/* Top Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16
          }}
        >
          {/* Emblem Icon */}
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: hasMocks ? (category.badgeColor || 'rgba(79, 70, 229, 0.1)') : '#e2e8f0',
              border: hasMocks ? `1px solid ${category.accentColor}30` : '1px solid #cbd5e1',
              boxShadow: hasMocks ? `0 2px 10px ${category.accentColor}20` : 'none'
            }}
          >
            <IconComponent size={24} color={hasMocks ? category.accentColor : '#64748b'} />
          </div>

          {/* Cadre Badge */}
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: 999,
              background: hasMocks ? 'rgba(79, 70, 229, 0.08)' : '#e2e8f0',
              border: hasMocks ? '1px solid rgba(79, 70, 229, 0.2)' : '1px solid #cbd5e1',
              color: hasMocks ? 'var(--primary)' : '#64748b',
              letterSpacing: '0.02em'
            }}
          >
            {category.cadre}
          </span>
        </div>

        {/* Title */}
        <h3
          style={{
            fontSize: '1.15rem',
            fontWeight: 800,
            fontFamily: 'Outfit',
            color: hasMocks ? 'var(--text-main)' : '#475569',
            marginBottom: 6,
            lineHeight: 1.3
          }}
        >
          {category.name}
        </h3>

        {/* Department & Post Code */}
        <div
          style={{
            fontSize: '0.78rem',
            color: hasMocks ? '#0284c7' : '#64748b',
            fontWeight: 700,
            marginBottom: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <span>{category.postCodes}</span>
          <span style={{ color: '#cbd5e1' }}>•</span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{category.shortName}</span>
        </div>

        {/* Description */}
        <p
          style={{
            fontSize: '0.84rem',
            color: hasMocks ? 'var(--text-muted)' : '#64748b',
            lineHeight: 1.5,
            marginBottom: 18,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}
        >
          {category.description}
        </p>
      </div>

      {/* Footer Details & Action Row */}
      <div style={{ width: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 12px',
            borderRadius: 10,
            background: hasMocks ? '#f8fafc' : '#e2e8f0',
            border: '1px solid var(--border-subtle)',
            marginBottom: 14,
            fontSize: '0.76rem',
            color: hasMocks ? 'var(--text-main)' : '#64748b'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: hasMocks ? 'var(--primary)' : '#64748b', fontWeight: 700 }}>
            <Timer size={13} />
            Full ({patternSummary.fullDurationMinutes}m)
          </span>
          <span style={{ color: '#cbd5e1' }}>|</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: hasMocks ? '#0284c7' : '#64748b', fontWeight: 700 }}>
            <Zap size={13} />
            Sectional ({patternSummary.sectionalDurationMinutes}m)
          </span>
          <span
            style={{
              marginLeft: 'auto',
              fontWeight: 800,
              color: hasMocks ? '#059669' : '#64748b',
              fontSize: '0.74rem'
            }}
          >
            {loading && !hasMocks ? 'Checking...' : hasMocks ? `${mockCount} ${mockCount === 1 ? 'Mock' : 'Mocks'}` : '0 Mocks'}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.85rem',
            fontWeight: 700,
            color: hasMocks ? category.accentColor : clickedNotice ? '#b45309' : '#64748b'
          }}
        >
          <span>
            {hasMocks
              ? 'Choose Format & Mocks'
              : clickedNotice
              ? 'There is no mock present'
              : loading
              ? 'Checking mock availability...'
              : 'No Mock Present'}
          </span>
          {hasMocks ? <ArrowRight size={16} /> : <Lock size={15} />}
        </div>
      </div>
    </>
  );

  const sharedLayoutStyle = {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '24px 22px',
    borderRadius: 18,
    textDecoration: 'none',
    position: 'relative',
    overflow: 'hidden',
    transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
  };

  if (hasMocks) {
    return (
      <Link
        href={`/category/${category.slug}`}
        className="clay-card category-card"
        style={{
          ...sharedLayoutStyle,
          color: 'inherit',
          border: '1px solid var(--border-subtle)',
          background: '#ffffff',
          boxShadow: '0 4px 18px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
          cursor: 'pointer'
        }}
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
      className="clay-card category-card is-empty"
      style={{
        ...sharedLayoutStyle,
        width: '100%',
        textAlign: 'left',
        font: 'inherit',
        border: '1px solid #cbd5e1',
        background: '#f1f5f9',
        boxShadow: 'none',
        cursor: 'not-allowed'
      }}
    >
      {cardInner}
    </button>
  );
}
