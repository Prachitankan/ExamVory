'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Timer,
  Zap,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  Lock,
  Sparkles,
  HelpCircle,
  FileCheck2,
  TrendingUp,
  ShieldCheck,
  Search,
  BookOpen,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight
} from 'lucide-react';
import { getCategoryBySlug, mockMatchesCategory } from '../../../../utils/categories';
import { fetchApi } from '../../../../utils/api';
import { notifyNoMock } from '../../../../components/NoMockToast';
import {
  resolvePatternForCategory,
  getPatternSummary,
  formatDurationLabel
} from '../../../../utils/patterns';

export default function CategoryMocksByFormatPage({ params: propParams }) {
  const hookParams = useParams();
  const router = useRouter();
  const slug = propParams?.slug || hookParams?.slug;
  const rawType = (propParams?.type || hookParams?.type || 'full').toLowerCase();

  // Normalize type: 'full' -> 'FULL', 'sectional' -> 'SECTIONAL'
  const activeType = rawType === 'sectional' ? 'SECTIONAL' : 'FULL';

  const [allMocks, setAllMocks] = useState([]);
  const [examPatterns, setExamPatterns] = useState([]);
  const category = useMemo(() => getCategoryBySlug(slug, allMocks), [slug, allMocks]);
  const patternSummary = useMemo(
    () => getPatternSummary(resolvePatternForCategory(category, examPatterns), category),
    [category, examPatterns]
  );

  const [mocks, setMocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadMocks();
  }, [slug]);

  const loadMocks = async () => {
    setLoading(true);
    try {
      const [data, patternsData] = await Promise.all([
        fetchApi('/mocks'),
        fetchApi('/exam-patterns').catch(() => ({ patterns: [] }))
      ]);
      const loadedMocks = data.mocks || [];
      setAllMocks(loadedMocks);
      setExamPatterns(patternsData.patterns || []);
      const resolvedCat = getCategoryBySlug(slug, loadedMocks);
      if (resolvedCat) {
        const catMocks = loadedMocks.filter((m) => mockMatchesCategory(m, resolvedCat));
        setMocks(catMocks);
      } else {
        setMocks(loadedMocks);
      }
    } catch (err) {
      console.error('Failed to load mocks:', err);
    } finally {
      setLoading(false);
    }
  };

  // Filtered by mockType (FULL or SECTIONAL) and search
  const filteredMocks = useMemo(() => {
    let list = mocks.filter((m) => m.mockType === activeType);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          (m.shift && m.shift.toLowerCase().includes(q)) ||
          (m.examYear && String(m.examYear).includes(q)) ||
          (m.description && m.description.toLowerCase().includes(q))
      );
    }

    return list;
  }, [mocks, activeType, searchQuery]);

  // Counts for the switcher tabs
  const fullCount = useMemo(() => mocks.filter((m) => m.mockType === 'FULL').length, [mocks]);
  const sectionalCount = useMemo(() => mocks.filter((m) => m.mockType === 'SECTIONAL').length, [mocks]);

  if (!category) {
    return (
      <div className="container" style={{ padding: '60px 0', minHeight: '60vh' }}>
        <div className="clay-card" style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center', padding: 40 }}>
          <h2 style={{ fontSize: '1.6rem', color: '#fff', marginBottom: 14 }}>Exam Category Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
            The requested exam category "{slug}" could not be found.
          </p>
          <Link href="/" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ArrowLeft size={16} />
            <span>Return to All Categories</span>
          </Link>
        </div>
      </div>
    );
  }

  const isFull = activeType === 'FULL';

  return (
    <div style={{ minHeight: '85vh', paddingBottom: 60 }}>
      {/* Top Breadcrumb & Navigation Bar */}
      <div
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          background: '#ffffff',
          padding: '14px 0'
        }}
      >
        <div className="container">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12
            }}
          >
            {/* Breadcrumb */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.84rem',
                color: 'var(--text-muted)'
              }}
            >
              <Link href="/" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
                Home
              </Link>
              <span>/</span>
              <Link href={`/category/${category.slug}`} style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
                {category.shortName}
              </Link>
              <span>/</span>
              <span style={{ color: isFull ? '#4f46e5' : '#0284c7', fontWeight: 700 }}>
                {isFull
                  ? `Full-Length Mocks (${formatDurationLabel(patternSummary.fullDurationMinutes)})`
                  : `Sectional Mocks (${formatDurationLabel(patternSummary.sectionalDurationMinutes)})`}
              </span>
            </div>

            {/* Back Button */}
            <Link
              href={`/category/${category.slug}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.82rem',
                color: '#4f46e5',
                textDecoration: 'none',
                fontWeight: 600
              }}
            >
              <ArrowLeft size={15} />
              <span>Back to Format Selection</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <section style={{ padding: '30px 0' }}>
        <div className="container">
          {/* Header Banner */}
          <div
            className="clay-card"
            style={{
              padding: '24px 26px',
              borderRadius: 18,
              background: '#ffffff',
              border: '1px solid var(--border-subtle)',
              marginBottom: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 18,
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: isFull ? 'rgba(79, 70, 229, 0.1)' : 'rgba(2, 132, 199, 0.1)',
                    border: isFull ? '1px solid rgba(79, 70, 229, 0.25)' : '1px solid rgba(2, 132, 199, 0.25)',
                    color: isFull ? '#4f46e5' : '#0284c7'
                  }}
                >
                  {isFull ? <Timer size={13} /> : <Zap size={13} />}
                  {isFull
                    ? `${patternSummary.fullDurationMinutes} Min • ${patternSummary.fullSectionsCount} Sections • ${patternSummary.fullNoSectionSwitch ? 'Strict Lock' : 'Switchable'}`
                    : `${patternSummary.sectionalDurationMinutes} Min • ${patternSummary.sectionalPartLabel} • ${patternSummary.sectionalNoSectionSwitch ? 'Strict Lock' : 'Switchable'}`}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {category.department}
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(1.4rem, 3.5vw, 1.85rem)',
                  fontWeight: 800,
                  fontFamily: 'Outfit',
                  color: 'var(--text-main)',
                  margin: '0 0 6px 0'
                }}
              >
                {category.name} - {isFull ? 'Full-Length Mock Papers' : 'Sectional Mock Drills'}
              </h1>

              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                {isFull
                  ? `All ${formatDurationLabel(patternSummary.fullDurationMinutes)} full-length papers with +${patternSummary.fullCorrectMarks} / -${patternSummary.fullNegativeMarks} marking and ${patternSummary.fullNoSectionSwitch ? 'strict section locks' : 'free section switching'}.`
                  : `All ${patternSummary.sectionalDurationMinutes}-minute speed & accuracy sectional drills (${patternSummary.sectionalPartLabel}, +${patternSummary.sectionalCorrectMarks} / -${patternSummary.sectionalNegativeMarks} marking).`}
              </p>
            </div>

            {/* Quick Stats Pill */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                background: '#f8fafc',
                padding: '12px 18px',
                borderRadius: 14,
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: isFull ? '#4f46e5' : '#0284c7', fontFamily: 'Outfit' }}>
                  {filteredMocks.length}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {isFull ? 'Full Papers' : 'Sectional Drills'}
                </div>
              </div>
              <div style={{ width: 1, height: 32, background: 'var(--border-subtle)' }} />
              <div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#059669', fontFamily: 'Outfit' }}>
                  100% Free
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  TCS iON CBT
                </div>
              </div>
            </div>
          </div>

          {/* Format Switcher Tabs & Search Bar */}
          <div
            className="clay-card"
            style={{
              padding: '16px 20px',
              borderRadius: 16,
              marginBottom: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              background: '#ffffff',
              border: '1px solid var(--border-subtle)',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.03)'
            }}
          >
            {/* Format Toggle Buttons */}
            <div style={{ display: 'flex', gap: 10 }}>
              {fullCount > 0 || isFull ? (
                <Link
                  href={`/category/${category.slug}/full`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 18px',
                    borderRadius: 12,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    transition: 'all 0.18s ease',
                    background: isFull ? '#4f46e5' : '#f1f5f9',
                    border: isFull ? '1px solid #4338ca' : '1px solid var(--border-subtle)',
                    color: isFull ? '#ffffff' : 'var(--text-muted)',
                    boxShadow: isFull ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none'
                  }}
                >
                  <Timer size={16} color={isFull ? '#ffffff' : 'var(--text-muted)'} />
                  <span>Full-Length Mocks ({fullCount})</span>
                </Link>
              ) : (
                <button
                  type="button"
                  aria-disabled="true"
                  onClick={(e) => notifyNoMock(`${category.shortName} (Full-Length Mocks)`, e.currentTarget)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 18px',
                    borderRadius: 12,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: '#94a3b8',
                    cursor: 'not-allowed',
                    opacity: 0.72
                  }}
                >
                  <Lock size={15} color="#94a3b8" />
                  <span>Full-Length Mocks (0)</span>
                </button>
              )}

              {sectionalCount > 0 || !isFull ? (
                <Link
                  href={`/category/${category.slug}/sectional`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 18px',
                    borderRadius: 12,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    transition: 'all 0.18s ease',
                    background: !isFull ? '#0284c7' : '#f1f5f9',
                    border: !isFull ? '1px solid #0369a1' : '1px solid var(--border-subtle)',
                    color: !isFull ? '#ffffff' : 'var(--text-muted)',
                    boxShadow: !isFull ? '0 4px 12px rgba(2, 132, 199, 0.25)' : 'none'
                  }}
                >
                  <Zap size={16} color={!isFull ? '#ffffff' : 'var(--text-muted)'} />
                  <span>Sectional Mocks ({sectionalCount})</span>
                </Link>
              ) : (
                <button
                  type="button"
                  aria-disabled="true"
                  onClick={(e) => notifyNoMock(`${category.shortName} (Sectional Mocks)`, e.currentTarget)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 18px',
                    borderRadius: 12,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: '#94a3b8',
                    cursor: 'not-allowed',
                    opacity: 0.72
                  }}
                >
                  <Lock size={15} color="#94a3b8" />
                  <span>Sectional Mocks (0)</span>
                </button>
              )}
            </div>

            {/* In-Category Search Box */}
            <div style={{ position: 'relative', flex: 1, minWidth: 240, maxWidth: 380 }}>
              <input
                type="text"
                placeholder={`Search ${category.shortName} papers (Shift, Year)...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="filter-input"
                style={{ paddingLeft: 38, width: '100%', fontSize: '0.84rem', background: '#ffffff', color: 'var(--text-main)', border: '1px solid var(--border-medium)' }}
              />
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#4f46e5'
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Test Cards Grid */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: '#4f46e5', fontWeight: 600 }}>
              Loading examination simulation papers...
            </div>
          ) : filteredMocks.length === 0 ? (
            <div className="clay-card" style={{ textAlign: 'center', padding: '50px 30px', background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: 'rgba(79, 70, 229, 0.1)',
                  margin: '0 auto 16px auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <FileCheck2 size={28} color="#4f46e5" />
              </div>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', marginBottom: 8, fontWeight: 700 }}>
                No {isFull ? 'Full-Length' : 'Sectional'} Mocks Found
              </h3>
              <p style={{ color: 'var(--text-muted)', maxWidth: 460, margin: '0 auto 20px auto', fontSize: '0.88rem' }}>
                {searchQuery
                  ? `No tests match your search "${searchQuery}". Try clearing the search query.`
                  : `Currently there are no ${isFull ? 'Full-Length' : 'Sectional'} tests uploaded for ${category.shortName}.`}
              </p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                {searchQuery ? (
                  <button onClick={() => setSearchQuery('')} className="btn btn-soft btn-sm">
                    Clear Search Query
                  </button>
                ) : (isFull ? sectionalCount : fullCount) > 0 ? (
                  <Link
                    href={`/category/${category.slug}/${isFull ? 'sectional' : 'full'}`}
                    className="btn btn-primary btn-sm"
                  >
                    Switch to {isFull ? 'Sectional Mocks' : 'Full-Length Mocks'}
                  </Link>
                ) : (
                  <Link href="/" className="btn btn-primary btn-sm">
                    Browse Available Exam Categories
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
                gap: 22
              }}
            >
              {filteredMocks.map((mock) => {
                const isSectional = mock.mockType === 'SECTIONAL';
                const mockDuration =
                  mock.durationMinutes ||
                  (isSectional ? patternSummary.sectionalDurationMinutes : patternSummary.fullDurationMinutes);
                const mockCorrect =
                  mock.markingScheme?.correct !== undefined
                    ? mock.markingScheme.correct
                    : isSectional
                    ? patternSummary.sectionalCorrectMarks
                    : patternSummary.fullCorrectMarks;
                const mockIncorrect =
                  mock.markingScheme?.incorrect !== undefined
                    ? mock.markingScheme.incorrect
                    : -(isSectional ? patternSummary.sectionalNegativeMarks : patternSummary.fullNegativeMarks);
                const mockNoSwitch =
                  mock.rules?.noSectionSwitch !== undefined
                    ? mock.rules.noSectionSwitch !== false
                    : isSectional
                    ? patternSummary.sectionalNoSectionSwitch
                    : patternSummary.fullNoSectionSwitch;
                return (
                  <div
                    key={mock.id}
                    className="clay-card mock-card"
                    style={{
                      padding: '24px 22px',
                      borderRadius: 18,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      border: isSectional
                        ? '1px solid rgba(2, 132, 199, 0.25)'
                        : '1px solid rgba(79, 70, 229, 0.25)',
                      background: '#ffffff',
                      position: 'relative',
                      overflow: 'hidden',
                      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                    }}
                  >
                    {/* Top ambient color bar */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 3,
                        background: isSectional
                          ? 'linear-gradient(90deg, #0284c7, #38bdf8)'
                          : 'linear-gradient(90deg, #4f46e5, #818cf8)'
                      }}
                    />

                    <div>
                      {/* Badge row */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 14
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            padding: '3px 9px',
                            borderRadius: 6,
                            background: isSectional ? 'rgba(2, 132, 199, 0.1)' : 'rgba(79, 70, 229, 0.1)',
                            color: isSectional ? '#0284c7' : '#4f46e5',
                            border: isSectional ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid rgba(79, 70, 229, 0.25)'
                          }}
                        >
                          {isSectional ? <Zap size={12} /> : <Timer size={12} />}
                          {isSectional
                            ? `Sectional (${mockDuration}m • ${mock.totalQuestions || patternSummary.sectionalQuestionsPerTest} Qs)`
                            : `Full-Length (${mockDuration}m)`}
                        </span>

                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: 'var(--text-muted)',
                            background: '#f1f5f9',
                            padding: '2px 8px',
                            borderRadius: 6
                          }}
                        >
                          {mock.examYear} Shift
                        </span>
                      </div>

                      {/* Title */}
                      <h3
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 800,
                          fontFamily: 'Outfit',
                          color: 'var(--text-main)',
                          marginBottom: 8,
                          lineHeight: 1.35
                        }}
                      >
                        {mock.title}
                      </h3>

                      {/* Shift details */}
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: '#0284c7',
                          fontWeight: 600,
                          marginBottom: 12
                        }}
                      >
                        {mock.shift || 'Shift 1'} • {mock.examDate || 'Actual Exam Shift'}
                      </div>

                      {/* Description */}
                      <p
                        style={{
                          fontSize: '0.82rem',
                          color: 'var(--text-muted)',
                          lineHeight: 1.5,
                          marginBottom: 16,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {mock.description}
                      </p>

                      {/* Spec tags grid */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: 8,
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: '#f8fafc',
                          border: '1px solid var(--border-subtle)',
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                          marginBottom: 18
                        }}
                      >
                        <div>
                          <span style={{ color: 'var(--text-dim)' }}>Questions:</span>{' '}
                          <strong style={{ color: 'var(--text-main)' }}>{mock.totalQuestions} Qs</strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-dim)' }}>Duration:</span>{' '}
                          <strong style={{ color: isSectional ? '#0284c7' : '#4f46e5' }}>
                            {mockDuration} Mins
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-dim)' }}>Marking:</span>{' '}
                          <strong style={{ color: '#e11d48' }}>
                            +{mockCorrect} / {mockIncorrect}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-dim)' }}>Sectioning:</span>{' '}
                          <strong style={{ color: mockNoSwitch ? '#d97706' : '#059669' }}>
                            {mockNoSwitch ? 'Strict Lock' : 'Switchable'}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Action Row */}
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 12,
                          fontSize: '0.75rem',
                          color: 'var(--text-dim)'
                        }}
                      >
                        <span>🌐 English + हिन्दी</span>
                        <span style={{ color: '#059669', fontWeight: 700 }}>
                          {mock.attemptsFull || 1200}+ Attempts
                        </span>
                      </div>

                      <Link
                        href={`/test/${mock.id}`}
                        className="btn btn-primary"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          padding: '10px 0'
                        }}
                      >
                        <span>Start Test Simulation</span>
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
