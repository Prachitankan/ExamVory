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
  BookOpen
} from 'lucide-react';
import { getCategoryBySlug, DSSSB_EXAM_CATEGORIES, mockMatchesCategory } from '../../../utils/categories';
import { fetchApi } from '../../../utils/api';
import { notifyNoMock } from '../../../components/NoMockToast';
import {
  resolvePatternForCategory,
  getPatternSummary,
  formatDurationLabel,
  formatDurationShort
} from '../../../utils/patterns';

export default function CategoryFormatSelectionPage({ params: propParams }) {
  const hookParams = useParams();
  const router = useRouter();
  const slug = propParams?.slug || hookParams?.slug;

  const [allMocks, setAllMocks] = useState([]);
  const [examPatterns, setExamPatterns] = useState([]);
  const category = useMemo(() => getCategoryBySlug(slug, allMocks), [slug, allMocks]);
  const patternSummary = useMemo(
    () => getPatternSummary(resolvePatternForCategory(category, examPatterns), category),
    [category, examPatterns]
  );

  const [mocks, setMocks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCategoryMocks();
  }, [slug]);

  const loadCategoryMocks = async () => {
    setLoading(true);
    try {
      const [data, patternsData] = await Promise.all([
        fetchApi('/mocks'),
        fetchApi('/exam-patterns').catch(() => ({ patterns: [] }))
      ]);
      const loaded = data.mocks || [];
      setAllMocks(loaded);
      setExamPatterns(patternsData.patterns || []);

      const resolvedCat = getCategoryBySlug(slug, loaded);
      if (resolvedCat) {
        const catMocks = loaded.filter((m) => mockMatchesCategory(m, resolvedCat));
        setMocks(catMocks);
      } else {
        setMocks(loaded);
      }
    } catch (err) {
      console.error('Failed to load mocks for category:', err);
    } finally {
      setLoading(false);
    }
  };

  const fullMocks = useMemo(() => {
    return mocks.filter((m) => m.mockType === 'FULL');
  }, [mocks]);

  const sectionalMocks = useMemo(() => {
    return mocks.filter((m) => m.mockType === 'SECTIONAL');
  }, [mocks]);

  const [clickedFormatNotice, setClickedFormatNotice] = useState(null);

  const handleEmptyFormatClick = (formatKey, formatTitle, e) => {
    e.preventDefault();
    setClickedFormatNotice(formatKey);
    notifyNoMock(`${category?.shortName || 'this exam'} (${formatTitle})`, e.currentTarget);
  };

  if (!category) {
    return (
      <div className="container" style={{ padding: '60px 0', minHeight: '60vh' }}>
        <div className="clay-card" style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center', padding: 40, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
          <h2 style={{ fontSize: '1.6rem', color: 'var(--text-main)', marginBottom: 14 }}>Exam Category Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
            The requested exam category "{slug}" could not be found in our catalog.
          </p>
          <Link href="/" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ArrowLeft size={16} />
            <span>Return to All Categories</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '80vh', paddingBottom: 60 }}>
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
              <span style={{ color: 'var(--text-main)', fontWeight: 700 }}>{category.name}</span>
            </div>

            {/* Back Button */}
            <Link
              href="/#exam-categories"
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
              <span>Back to All Categories</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Category Header Hero */}
      <section style={{ padding: '36px 0 24px 0' }}>
        <div className="container">
          <div
            className="clay-card"
            style={{
              padding: '32px 28px',
              borderRadius: 20,
              background: '#ffffff',
              border: '1px solid var(--border-subtle)',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
            }}
          >
            {/* Ambient accent bar */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 4,
                background: `linear-gradient(90deg, #4f46e5, #0284c7, #059669)`
              }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 20
              }}
            >
              <div style={{ maxWidth: 740 }}>
                {/* Badges */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(79, 70, 229, 0.08)',
                      border: '1px solid rgba(79, 70, 229, 0.25)',
                      color: '#4f46e5'
                    }}
                  >
                    {category.cadre}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(2, 132, 199, 0.08)',
                      border: '1px solid rgba(2, 132, 199, 0.25)',
                      color: '#0284c7'
                    }}
                  >
                    {category.postCodes}
                  </span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(5, 150, 105, 0.08)',
                      border: '1px solid rgba(5, 150, 105, 0.25)',
                      color: '#059669'
                    }}
                  >
                    {category.totalVacancies}
                  </span>
                </div>

                <h1
                  style={{
                    fontSize: 'clamp(1.7rem, 4vw, 2.3rem)',
                    fontWeight: 800,
                    fontFamily: 'Outfit',
                    color: 'var(--text-main)',
                    margin: '0 0 10px 0',
                    lineHeight: 1.2
                  }}
                >
                  {category.name}
                </h1>

                <p style={{ fontSize: '0.94rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
                  {category.description}
                </p>

                <div style={{ marginTop: 14, fontSize: '0.82rem', color: '#0284c7', fontWeight: 600 }}>
                  🏛️ {category.department}
                </div>
              </div>

              {/* Total Mock Counts Panel */}
              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  alignSelf: 'center'
                }}
              >
                <div
                  style={{
                    background: '#f8fafc',
                    padding: '14px 20px',
                    borderRadius: 14,
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'center',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
                  }}
                >
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#4f46e5', fontFamily: 'Outfit' }}>
                    {fullMocks.length}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Full Mocks ({formatDurationShort(patternSummary.fullDurationMinutes)})
                  </div>
                </div>

                <div
                  style={{
                    background: '#f8fafc',
                    padding: '14px 20px',
                    borderRadius: 14,
                    border: '1px solid var(--border-subtle)',
                    textAlign: 'center',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
                  }}
                >
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0284c7', fontFamily: 'Outfit' }}>
                    {sectionalMocks.length}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Sectional ({formatDurationShort(patternSummary.sectionalDurationMinutes)})
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The 2 Category Cards Section (Full-Length & Sectional) */}
      <section style={{ padding: '16px 0 36px 0' }}>
        <div className="container">
          <div style={{ marginBottom: 22 }}>
            <span className="status-pill" style={{ marginBottom: 8 }}>
              <Layers size={14} />
              Step 1: Choose Mock Test Format
            </span>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: '8px 0 4px 0' }}>
              Select Format for {category.shortName}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
              Select either the complete {formatDurationLabel(patternSummary.fullDurationMinutes)} Full-Length CBT simulation or the high-speed {patternSummary.sectionalDurationMinutes}-minute Sectional drill.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 22
            }}
          >
            {[
              {
                key: 'full',
                href: `/category/${category.slug}/full`,
                cardClass: 'format-full',
                title: 'Full-Length Mock Tests',
                badge: patternSummary.fullTimerType === 'SECTIONAL' ? 'Sectional Timer CBT' : 'Comprehensive CBT',
                description: `Complete ${formatDurationLabel(patternSummary.fullDurationMinutes)} simulation covering ${patternSummary.fullSectionsCount} core sections (${patternSummary.fullTotalQuestions} questions, +${patternSummary.fullCorrectMarks} / -${patternSummary.fullNegativeMarks} marking). ${patternSummary.fullNoSectionSwitch ? 'Strict sectional sequencing is enforced.' : 'Free switching between sections is allowed.'}`,
                count: fullMocks.length,
                accent: '#4f46e5',
                accentDark: '#4338ca',
                strip: 'linear-gradient(90deg, #4f46e5, #818cf8)',
                badgeBg: 'rgba(79, 70, 229, 0.1)',
                badgeBorder: 'rgba(79, 70, 229, 0.25)',
                ctaShadow: '0 4px 14px rgba(79, 70, 229, 0.3)',
                ctaText: `View Full-Length Mocks (${fullMocks.length})`,
                icon: Timer,
                specs: [
                  {
                    label: 'Timer Duration',
                    value:
                      patternSummary.fullTimerType === 'SECTIONAL' && patternSummary.fullSectionalDuration > 0
                        ? `${patternSummary.fullDurationMinutes} Min (${patternSummary.fullSectionalDuration}m/sec)`
                        : formatDurationLabel(patternSummary.fullDurationMinutes),
                    color: '#4f46e5'
                  },
                  {
                    label: 'Total Questions',
                    value: `${patternSummary.fullTotalQuestions} Questions (${patternSummary.fullSectionsCount} Sec)`,
                    color: 'var(--text-main)'
                  },
                  {
                    label: 'Section Swapping',
                    value: patternSummary.fullNoSectionSwitch ? 'Strict Lock' : 'Switchable',
                    color: patternSummary.fullNoSectionSwitch ? '#d97706' : '#059669',
                    icon: patternSummary.fullNoSectionSwitch ? Lock : CheckCircle2
                  },
                  {
                    label: 'Marking Scheme',
                    value: `+${patternSummary.fullCorrectMarks} / -${patternSummary.fullNegativeMarks} Marks`,
                    color: '#e11d48'
                  }
                ]
              },
              {
                key: 'sectional',
                href: `/category/${category.slug}/sectional`,
                cardClass: 'format-sectional',
                title: 'Sectional Mock Tests',
                badge:
                  patternSummary.sectionalSubsections > 1
                    ? `Speed Drill (${patternSummary.sectionalQuestionsPerTest} Qs / ${patternSummary.sectionalSubsections} Parts)`
                    : `Speed Drill (${patternSummary.sectionalQuestionsPerTest} Qs)`,
                description:
                  patternSummary.sectionalSubsections > 1
                    ? `${patternSummary.sectionalDurationMinutes}-minute high-velocity drills structured as ${patternSummary.sectionalPartLabel} (+${patternSummary.sectionalCorrectMarks} / -${patternSummary.sectionalNegativeMarks} marking). ${patternSummary.sectionalNoSectionSwitch ? 'Strict part sequencing enforced.' : 'Free switching between parts allowed.'}`
                    : `${patternSummary.sectionalDurationMinutes}-minute focused single-subject drills with ${patternSummary.sectionalQuestionsPerTest} questions (+${patternSummary.sectionalCorrectMarks} / -${patternSummary.sectionalNegativeMarks} marking) for rapid accuracy practice.`,
                count: sectionalMocks.length,
                accent: '#0284c7',
                accentDark: '#0369a1',
                strip: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                badgeBg: 'rgba(2, 132, 199, 0.1)',
                badgeBorder: 'rgba(2, 132, 199, 0.25)',
                ctaShadow: '0 4px 14px rgba(2, 132, 199, 0.3)',
                ctaText: `View Sectional Mocks (${sectionalMocks.length})`,
                icon: Zap,
                specs: [
                  {
                    label: 'Timer Duration',
                    value: `${formatDurationLabel(patternSummary.sectionalDurationMinutes)}${patternSummary.sectionalTimerType === 'SECTIONAL' ? ' (Sec)' : ' Total'}`,
                    color: '#0284c7'
                  },
                  {
                    label: 'Part Structure',
                    value: patternSummary.sectionalPartLabel,
                    color: 'var(--text-main)'
                  },
                  {
                    label: 'Part Transition',
                    value: patternSummary.sectionalNoSectionSwitch ? 'Strict Lock' : 'Switchable',
                    color: patternSummary.sectionalNoSectionSwitch ? '#d97706' : '#059669',
                    icon: patternSummary.sectionalNoSectionSwitch ? Lock : CheckCircle2
                  },
                  {
                    label: 'Marking Scheme',
                    value: `+${patternSummary.sectionalCorrectMarks} / -${patternSummary.sectionalNegativeMarks} Marks`,
                    color: '#e11d48'
                  }
                ]
              }
            ].map((fmt) => {
              const IconComp = fmt.icon;
              const isAvailable = fmt.count > 0;
              const showClickedMsg = clickedFormatNotice === fmt.key;

              const content = (
                <>
                  {/* Top Accent Strip */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 4,
                      background: isAvailable ? fmt.strip : 'linear-gradient(90deg, #cbd5e1, #94a3b8)'
                    }}
                  />

                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                      <div
                        style={{
                          width: 54,
                          height: 54,
                          borderRadius: 16,
                          background: isAvailable ? fmt.badgeBg : '#e2e8f0',
                          border: isAvailable ? `1px solid ${fmt.badgeBorder}` : '1px solid #cbd5e1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: isAvailable ? `0 2px 10px ${fmt.badgeBg}` : 'none'
                        }}
                      >
                        <IconComp size={28} color={isAvailable ? fmt.accent : '#64748b'} />
                      </div>

                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          padding: '5px 12px',
                          borderRadius: 999,
                          background: isAvailable ? fmt.badgeBg : '#e2e8f0',
                          border: isAvailable ? `1px solid ${fmt.badgeBorder}` : '1px solid #cbd5e1',
                          color: isAvailable ? fmt.accent : '#64748b',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em'
                        }}
                      >
                        {fmt.badge}
                      </span>
                    </div>

                    <h3
                      style={{
                        fontSize: '1.45rem',
                        fontWeight: 800,
                        fontFamily: 'Outfit',
                        color: isAvailable ? 'var(--text-main)' : '#475569',
                        marginBottom: 8
                      }}
                    >
                      {fmt.title}
                    </h3>

                    <p style={{ fontSize: '0.88rem', color: isAvailable ? 'var(--text-muted)' : '#64748b', lineHeight: 1.55, marginBottom: 20 }}>
                      {fmt.description}
                    </p>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 10,
                        marginBottom: 24
                      }}
                    >
                      {fmt.specs.map((spec) => {
                        const SpecIcon = spec.icon;
                        return (
                          <div
                            key={spec.label}
                            style={{
                              background: isAvailable ? '#f8fafc' : '#e2e8f0',
                              padding: '10px 14px',
                              borderRadius: 12,
                              border: '1px solid var(--border-subtle)'
                            }}
                          >
                            <div style={{ fontSize: '0.72rem', color: isAvailable ? 'var(--text-muted)' : '#64748b', fontWeight: 600 }}>
                              {spec.label}
                            </div>
                            <div
                              style={{
                                fontSize: SpecIcon ? '0.92rem' : '1rem',
                                fontWeight: SpecIcon ? 700 : 800,
                                color: isAvailable ? spec.color : '#64748b',
                                fontFamily: SpecIcon ? 'inherit' : 'Outfit',
                                display: SpecIcon ? 'flex' : 'block',
                                alignItems: 'center',
                                gap: 4
                              }}
                            >
                              {SpecIcon && <SpecIcon size={13} />}
                              {spec.value}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Action Button */}
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 18px',
                      borderRadius: 12,
                      background: isAvailable
                        ? `linear-gradient(135deg, ${fmt.accent}, ${fmt.accentDark})`
                        : '#cbd5e1',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                      color: isAvailable ? '#ffffff' : '#475569',
                      boxShadow: isAvailable ? fmt.ctaShadow : 'none'
                    }}
                  >
                    <span>
                      {isAvailable
                        ? fmt.ctaText
                        : showClickedMsg
                        ? 'There is no mock present'
                        : loading
                        ? 'Checking available mocks...'
                        : 'No Mock Present (0)'}
                    </span>
                    {isAvailable ? <ArrowRight size={18} /> : <Lock size={17} />}
                  </div>
                </>
              );

              const cardStyle = {
                padding: '30px 26px',
                borderRadius: 20,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
                overflow: 'hidden'
              };

              return isAvailable ? (
                <Link
                  key={fmt.key}
                  href={fmt.href}
                  className={`clay-card format-card ${fmt.cardClass}`}
                  style={{
                    ...cardStyle,
                    border: '1px solid var(--border-subtle)',
                    background: '#ffffff',
                    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
                  }}
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={fmt.key}
                  type="button"
                  aria-disabled="true"
                  onClick={(e) => handleEmptyFormatClick(fmt.key, fmt.title, e)}
                  className={`clay-card format-card ${fmt.cardClass} is-empty`}
                  style={{
                    ...cardStyle,
                    width: '100%',
                    textAlign: 'left',
                    font: 'inherit',
                    border: '1px solid #cbd5e1',
                    background: '#f1f5f9',
                    boxShadow: 'none',
                    cursor: 'not-allowed'
                  }}
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
