'use client';

import React from 'react';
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
  Sparkles
} from 'lucide-react';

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

export default function CategoryCard({ category, mockCount = 0 }) {
  const IconComponent = ICON_MAP[category.icon] || ShieldCheck;

  return (
    <Link
      href={`/category/${category.slug}`}
      className="clay-card category-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 22px',
        borderRadius: 18,
        textDecoration: 'none',
        color: 'inherit',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid var(--border-subtle)',
        background: '#ffffff',
        boxShadow: '0 4px 18px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        cursor: 'pointer'
      }}
    >
      {/* Top glowing ambient accent */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: `linear-gradient(90deg, transparent, ${category.accentColor}, transparent)`,
          opacity: 0.8
        }}
      />

      <div>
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
              background: category.badgeColor || 'rgba(79, 70, 229, 0.1)',
              border: `1px solid ${category.accentColor}30`,
              boxShadow: `0 2px 10px ${category.accentColor}20`
            }}
          >
            <IconComponent size={24} color={category.accentColor} />
          </div>

          {/* Cadre Badge */}
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: 999,
              background: 'rgba(79, 70, 229, 0.08)',
              border: '1px solid rgba(79, 70, 229, 0.2)',
              color: 'var(--primary)',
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
            color: 'var(--text-main)',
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
            color: '#0284c7',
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
            color: 'var(--text-muted)',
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

      {/* Footer Details & Action Button */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 12px',
            borderRadius: 10,
            background: '#f8fafc',
            border: '1px solid var(--border-subtle)',
            marginBottom: 14,
            fontSize: '0.76rem',
            color: 'var(--text-main)'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--primary)', fontWeight: 700 }}>
            <Timer size={13} />
            Full (120m)
          </span>
          <span style={{ color: '#cbd5e1' }}>|</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#0284c7', fontWeight: 700 }}>
            <Zap size={13} />
            Sectional (24m)
          </span>
          {mockCount > 0 && (
            <span
              style={{
                marginLeft: 'auto',
                fontWeight: 800,
                color: '#059669',
                fontSize: '0.74rem'
              }}
            >
              {mockCount} Mocks
            </span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.85rem',
            fontWeight: 700,
            color: category.accentColor
          }}
        >
          <span>Choose Format & Mocks</span>
          <ArrowRight size={16} />
        </div>
      </div>
    </Link>
  );
}
