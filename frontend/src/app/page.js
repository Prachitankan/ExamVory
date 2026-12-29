'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Search, RefreshCw, ArrowRight, ArrowLeft, Lock } from 'lucide-react';
import { fetchApi } from '../utils/api';
import { ALL_EXAM_CATEGORIES, mockMatchesCategory } from '../utils/categories';
import { resolvePatternForCategory, formatDurationShort } from '../utils/patterns';
import CategoryCard from '../components/CategoryCard';
import TestimonialsSection from '../components/TestimonialsSection';
import HeroTypewriter from '../components/HeroTypewriter';
import HeroArena from '../components/HeroArena';
import SuccessStoriesCarousel from '../components/SuccessStoriesCarousel';

const CLAY_CLASSES = ['clay-teal', 'clay-lavender', 'clay-pink', 'clay-ochre', 'clay-peach'];

const EXAM_GROUP_ORDER = ['DSSSB', 'SSC', 'RAILWAYS', 'BANKING', 'DRILLS'];

const EXAM_GROUP_META = {
  DSSSB: {
    label: 'DSSSB',
    badge: 'Delhi Govt',
    description: 'ASO, DASS Grade II/IV, TGT, PGT, PRT, Warder, Patwari & Delhi Govt CBT exams.'
  },
  SSC: {
    label: 'SSC',
    badge: 'Central Govt',
    description: 'SSC CGL, CHSL, MTS & Havaldar, CPO SI, and GD Constable Tier CBT exams.'
  },
  RAILWAYS: {
    label: 'Railways',
    badge: 'RRB / RRC',
    description: 'RRB NTPC, Group D Level-1, ALP & Technician, and Junior Engineer (JE) exams.'
  },
  BANKING: {
    label: 'Banking',
    badge: 'IBPS / SBI',
    description: 'IBPS PO, IBPS Clerk, SBI PO, and SBI Clerk Prelims & Mains speed tests.'
  },
  DRILLS: {
    label: 'Sectional Drills',
    badge: 'Speed Practice',
    description: 'Subject-wise speed drills for Maths, Reasoning, GK, English, and Hindi.'
  }
};

function normalizeExamKey(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  const upper = val.toUpperCase();
  if (upper === 'ALL') return '';
  if (upper.includes('DSSSB')) return 'DSSSB';
  if (upper.includes('SSC')) return 'SSC';
  if (upper.includes('RAILWAY') || upper.includes('RRB')) return 'RAILWAYS';
  if (upper.includes('BANK') || upper.includes('IBPS') || upper.includes('SBI')) return 'BANKING';
  if (upper.includes('SECTIONAL') || upper === 'DRILLS' || upper.includes('DRILL')) return 'DRILLS';
  return upper.replace(/[^A-Z0-9]+/g, ' ').trim();
}

function formatExamLabel(key, rawHint = '') {
  if (EXAM_GROUP_META[key]?.label) return EXAM_GROUP_META[key].label;
  const src = String(rawHint || key || '').trim();
  if (!src) return 'Other Exams';
  if (src.length <= 5 && src === src.toUpperCase()) return src;
  return src
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length <= 3 && /^(rr|po|si|je|gd|up|mp|hp|uk|jk|tn|ap|ts|ctet|tet|nda|cds|upsc|ssc|rrb|ibps|sbi)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function slugifyText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function mockMatchesCategoryInGroup(mock, cat) {
  const mockKey = normalizeExamKey(mock?.exam);
  const catKey = normalizeExamKey(cat?.group);
  if (mockKey && catKey && mockKey !== 'OTHER' && catKey !== 'OTHER' && mockKey !== catKey) {
    return false;
  }
  return mockMatchesCategory(mock, cat);
}

export default function HomePage() {
  const [mocks, setMocks] = useState([]);
  const [examPatterns, setExamPatterns] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedExamKey, setSelectedExamKey] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [featuredVisible, setFeaturedVisible] = useState(5);

  const allCatsDialogRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [mocksData, patternsData, storiesData] = await Promise.all([
          fetchApi('/mocks'),
          fetchApi('/exam-patterns').catch(() => ({ patterns: [] })),
          fetchApi('/stories').catch(() => ({ stories: [] }))
        ]);
        if (!active) return;
        setMocks(mocksData.mocks || []);
        setExamPatterns(patternsData?.patterns || []);
        setStories(storiesData?.stories || []);
      } catch (err) {
        console.error('Failed to load home data:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  // Accessible outside-click dismiss for View All Categories dialog
  useEffect(() => {
    const dlg = allCatsDialogRef.current;
    if (!dlg) return;
    dlg.setAttribute('closedby', 'any');
    const isOutside = (ev) => {
      const r = dlg.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    let downOutside = false;
    const onDown = (ev) => { downOutside = isOutside(ev); };
    const onUp = (ev) => {
      if (downOutside && isOutside(ev)) dlg.close();
      downOutside = false;
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, []);

  // Combine predefined sub-categories with any custom live categories / exam names from MongoDB
  const { allAvailableCategories, categoryCounts, examGroups } = useMemo(() => {
    const rawLabelByKey = new Map();
    const list = ALL_EXAM_CATEGORIES.map((c) => {
      const normalizedGroup = normalizeExamKey(c.group) || 'OTHER';
      return { ...c, group: normalizedGroup };
    });

    mocks.forEach((m) => {
      const mockExamKey = normalizeExamKey(m.exam) || 'OTHER';
      if (m.exam && !rawLabelByKey.has(mockExamKey)) {
        rawLabelByKey.set(mockExamKey, String(m.exam).trim());
      }
      const alreadyMatched = list.some((c) => mockMatchesCategoryInGroup(m, c));
      if (m.category && !alreadyMatched) {
        const catSlug = slugifyText(m.category) || 'general';
        const uniqueId = `${slugifyText(mockExamKey)}-${catSlug}`;
        const duplicate = list.some((c) => c.group === mockExamKey && c.name.toLowerCase() === m.category.trim().toLowerCase());
        if (!duplicate) {
          list.push({
            id: uniqueId,
            slug: catSlug,
            group: mockExamKey,
            name: m.category.trim(),
            shortName: m.category.trim(),
            department: `${formatExamLabel(mockExamKey, m.exam)} Examination`,
            postCodes: 'Live CBT Mock Paper',
            cadre: 'Official Mock Series',
            description: `Custom practice mock tests and sectional drills for ${m.category.trim()}.`
          });
        }
      }
    });

    const counts = {};
    list.forEach((cat) => {
      const key = `${cat.group}::${cat.id}`;
      counts[key] = mocks.filter((m) => mockMatchesCategoryInGroup(m, cat)).length;
    });

    const groupKeys = [...EXAM_GROUP_ORDER];
    list.forEach((cat) => {
      if (cat.group && !groupKeys.includes(cat.group)) {
        groupKeys.push(cat.group);
      }
    });
    examPatterns.forEach((p) => {
      const pk = normalizeExamKey(p.examType);
      if (pk && pk !== 'OTHER') {
        if (!rawLabelByKey.has(pk) && p.examType) {
          rawLabelByKey.set(pk, String(p.examType).trim());
        }
        if (!groupKeys.includes(pk)) {
          groupKeys.push(pk);
        }
      }
    });

    const groups = groupKeys
      .filter((key) => {
        if (key !== 'OTHER') return true;
        return mocks.some((m) => (normalizeExamKey(m.exam) || 'OTHER') === 'OTHER');
      })
      .map((key) => {
        const meta = EXAM_GROUP_META[key];
        const subCats = list
          .filter((c) => c.group === key)
          .sort((a, b) => {
            const ac = counts[`${a.group}::${a.id}`] || 0;
            const bc = counts[`${b.group}::${b.id}`] || 0;
            if (ac > 0 && bc === 0) return -1;
            if (ac === 0 && bc > 0) return 1;
            return 0;
          });
        const totalMocks = mocks.filter((m) => {
          const mk = normalizeExamKey(m.exam) || 'OTHER';
          if (mk === key) return true;
          return subCats.some((c) => mockMatchesCategoryInGroup(m, c));
        }).length;
        const activeCategoriesCount = subCats.filter((c) => (counts[`${c.group}::${c.id}`] || 0) > 0).length;
        const matchingPattern = examPatterns.find((p) => normalizeExamKey(p.examType) === key) || null;
        const displayName = formatExamLabel(key, rawLabelByKey.get(key));

        return {
          key,
          name: displayName,
          badge: meta?.badge || (matchingPattern ? 'Custom Pattern' : 'Exam Series'),
          description:
            meta?.description ||
            `Explore active and upcoming mock test categories under ${displayName}.`,
          categories: subCats,
          totalMocks,
          activeCategoriesCount,
          pattern: matchingPattern
        };
      });

    return {
      allAvailableCategories: list,
      categoryCounts: counts,
      examGroups: groups
    };
  }, [mocks, examPatterns]);

  const activeExam = useMemo(
    () => (selectedExamKey ? examGroups.find((g) => g.key === selectedExamKey) || null : null),
    [examGroups, selectedExamKey]
  );

  const normalizedQuery = searchQuery.toLowerCase().trim();

  const filteredExamGroups = useMemo(() => {
    if (!normalizedQuery) return examGroups;
    return examGroups.filter((grp) => {
      if (
        grp.name.toLowerCase().includes(normalizedQuery) ||
        grp.key.toLowerCase().includes(normalizedQuery) ||
        grp.description.toLowerCase().includes(normalizedQuery)
      ) {
        return true;
      }
      return grp.categories.some(
        (c) =>
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.shortName.toLowerCase().includes(normalizedQuery) ||
          (c.department && c.department.toLowerCase().includes(normalizedQuery)) ||
          (c.postCodes && c.postCodes.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [examGroups, normalizedQuery]);

  const filteredSubCategories = useMemo(() => {
    const source = activeExam ? activeExam.categories : allAvailableCategories;
    if (!normalizedQuery) return source;
    return source.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.shortName.toLowerCase().includes(normalizedQuery) ||
        (c.department && c.department.toLowerCase().includes(normalizedQuery)) ||
        (c.postCodes && c.postCodes.toLowerCase().includes(normalizedQuery)) ||
        (c.cadre && c.cadre.toLowerCase().includes(normalizedQuery))
    );
  }, [activeExam, allAvailableCategories, normalizedQuery]);

  const searchMatchingMocks = useMemo(() => {
    if (!normalizedQuery) return [];
    return mocks.filter((m) => {
      if (activeExam && (normalizeExamKey(m.exam) || 'OTHER') !== activeExam.key) {
        return false;
      }
      return (
        m.title.toLowerCase().includes(normalizedQuery) ||
        m.category.toLowerCase().includes(normalizedQuery) ||
        (m.exam && m.exam.toLowerCase().includes(normalizedQuery)) ||
        (m.shift && m.shift.toLowerCase().includes(normalizedQuery)) ||
        (m.examYear && String(m.examYear).includes(normalizedQuery)) ||
        (m.description && m.description.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [mocks, normalizedQuery, activeExam]);

  // Featured Shift Papers: strictly Full-Length mocks only
  const sortedFeaturedMocks = useMemo(() => {
    return [...mocks]
      .filter((m) => String(m.mockType || 'FULL').toUpperCase() === 'FULL')
      .sort((a, b) => (b.attemptsFull || 0) - (a.attemptsFull || 0));
  }, [mocks]);

  const visibleFeatured = sortedFeaturedMocks.slice(0, featuredVisible);
  const remainingFeatured = sortedFeaturedMocks.length - visibleFeatured.length;
  const showViewAllExams = !activeExam && filteredExamGroups.length > 6;
  const displayedExamGroups = showViewAllExams ? filteredExamGroups.slice(0, 5) : filteredExamGroups;
  const showViewAllSubs = Boolean(activeExam) && filteredSubCategories.length > 6;
  const displayedSubCategories = showViewAllSubs ? filteredSubCategories.slice(0, 5) : filteredSubCategories;

  return (
    <div>
      {/* 1. #FFEBCD Hero Band + Typewriter Headline + Transparent Cursor-Reactive Arena */}
      <section className="band band-cream">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>
              Master Real Exam Shifts with <br />
              <HeroTypewriter />
            </h1>
            <p className="lead">
              Practice authentic previous year question papers with real exam timers, strict section sequencing, bilingual English &amp; Hindi views, and instant score analytics.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href="#featured-shifts" className="btn btn-ink">Start a Mock Test →</a>
              <Link href="/calculator" className="btn btn-sky">Rank &amp; Marks Calculator</Link>
              <Link href="/submit-mock" className="btn btn-outline">Submit Missing Paper</Link>
            </div>
          </div>

          <HeroArena />
        </div>
      </section>

      {/* 2. Highlighted Featured Shift Papers (Right after Hero · 5 at once + View More) */}
      <section className="band band-featured-spotlight" id="featured-shifts">
        <div className="container">
          <div className="featured-spotlight-shell">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
              <div style={{ display: 'grid', gap: 8 }}>
                <span className="chip is-sky" style={{ width: 'fit-content' }}>⚡ Quick Start · Full-Length Shift Papers</span>
                <h2 className="section-title">Featured Shift Papers</h2>
                <p className="lead">Jump straight into verified full-length previous year mock tests across active categories.</p>
              </div>
              <Link href="/submit-mock" className="btn btn-outline">+ Submit Missing Paper</Link>
            </div>

            <div className="table-wrap">
              <table className="lms-table">
                <thead>
                  <tr>
                    <th>Paper Title</th>
                    <th>Category</th>
                    <th>Format</th>
                    <th>Duration &amp; Marking</th>
                    <th>Attempts</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-meta)' }}>
                        Loading verified full-length shift papers...
                      </td>
                    </tr>
                  ) : visibleFeatured.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-meta)' }}>
                        No published full-length mock tests yet. Submit a paper or publish from the Admin Panel.
                      </td>
                    </tr>
                  ) : (
                    visibleFeatured.map((mock) => (
                      <tr key={mock.id}>
                        <td className="cell-title">
                          <strong style={{ color: 'var(--ink)' }}>{mock.title}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-meta)', marginTop: 2 }}>
                            {mock.examYear ? `${mock.examYear} Shift` : ''} {mock.shift ? `· ${mock.shift}` : ''}
                          </div>
                        </td>
                        <td className="cell-category">
                          <span className="chip is-cat">{mock.category}</span>
                        </td>
                        <td className="cell-nowrap">
                          <span className="chip is-blue">Full-Length</span>
                        </td>
                        <td className="cell-nowrap">
                          {mock.durationMinutes} min · +{mock.markingScheme?.correct ?? 1} / {mock.markingScheme?.incorrect ?? -0.25}
                        </td>
                        <td className="cell-nowrap">{((mock.attemptsFull || 0) + (mock.attemptsSectional || 0)).toLocaleString()}</td>
                        <td className="cell-nowrap" style={{ textAlign: 'right' }}>
                          <Link href={`/test/${mock.id}`} className="btn btn-sky btn-sm">
                            Start Mock
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {sortedFeaturedMocks.length > 5 && (
                <div className="featured-more-bar">
                  {remainingFeatured > 0 ? (
                    <button
                      type="button"
                      className="btn btn-ink btn-sm"
                      onClick={() => setFeaturedVisible((n) => n + 5)}
                    >
                      View More (+{Math.min(5, remainingFeatured)} Mocks · {remainingFeatured} remaining)
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-chip btn-sm"
                      onClick={() => setFeaturedVisible(5)}
                    >
                      Show Less (Top 5)
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Two-Level Exam Categories (#ebf8ff band · Top-level Exam cards -> drill-down sub-categories) */}
      <section className="band band-blue" id="exam-categories">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 22 }}>
            <div style={{ display: 'grid', gap: 8 }}>
              <h2 className="section-title">
                {activeExam ? `${activeExam.name} Categories` : 'Choose Your Exam'}
              </h2>
              <p className="lead">
                {activeExam
                  ? `${activeExam.activeCategoriesCount} active · ${Math.max(0, activeExam.categories.length - activeExam.activeCategoriesCount)} upcoming · ${activeExam.totalMocks} ${activeExam.totalMocks === 1 ? 'mock' : 'mocks'} available. Colored cards are live to attempt; muted cards have no mocks yet.`
                  : 'Select an exam card to explore its active and upcoming post categories. New exam names added via submission or admin upload appear here automatically.'}
              </p>
            </div>

            <div style={{ position: 'relative', flex: '0 1 360px', minWidth: 240 }}>
              <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', pointerEvents: 'none' }} aria-hidden="true" />
              <input
                type="search"
                placeholder={activeExam ? `Search inside ${activeExam.name}...` : 'Search exams, posts, or shift papers...'}
                aria-label={activeExam ? `Search inside ${activeExam.name}` : 'Search exams, posts, or shift papers'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="filter-input"
                style={{ paddingLeft: 40, borderRadius: 9999 }}
              />
            </div>
          </div>

          {activeExam && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSelectedExamKey(null);
                  setSearchQuery('');
                }}
              >
                <ArrowLeft size={14} aria-hidden="true" /> Back to All Exams
              </button>
              <span className="chip is-sky">{activeExam.name}</span>
              <span className="chip">{activeExam.categories.length} {activeExam.categories.length === 1 ? 'Category' : 'Categories'}</span>
              <span className={`chip ${activeExam.totalMocks > 0 ? 'is-ok' : ''}`}>
                {activeExam.totalMocks > 0 ? `${activeExam.totalMocks} live ${activeExam.totalMocks === 1 ? 'mock' : 'mocks'}` : 'No mocks yet'}
              </span>
            </div>
          )}

          {/* Top-level Exam Cards */}
          {!activeExam ? (
            filteredExamGroups.length === 0 ? (
              <div className="clay-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <p style={{ marginBottom: 14 }}>No exams found matching &ldquo;{searchQuery}&rdquo;.</p>
                <button type="button" onClick={() => setSearchQuery('')} className="btn btn-ink btn-sm">
                  <RefreshCw size={14} /> Show All Exams
                </button>
              </div>
            ) : (
              <div className="category-grid">
                {displayedExamGroups.map((exam, idx) => {
                  const hasMocks = exam.totalMocks > 0;
                  const hueClass = CLAY_CLASSES[idx % CLAY_CLASSES.length];
                  return (
                    <button
                      key={exam.key}
                      type="button"
                      className={`clay-box cat-card exam-group-card ${hueClass}`}
                      onClick={() => {
                        setSelectedExamKey(exam.key);
                        setSearchQuery('');
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
                        <span className="clay-mini-ui">{exam.badge}</span>
                        <span className="clay-mini-ui">
                          {loading && !hasMocks
                            ? 'Checking...'
                            : hasMocks
                              ? `${exam.totalMocks} ${exam.totalMocks === 1 ? 'mock' : 'mocks'}`
                              : 'No mocks'}
                        </span>
                      </div>

                      <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.15, color: 'inherit' }}>
                          {exam.name}
                        </div>
                        <div className="clay-muted" style={{ fontSize: '0.84rem', lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {exam.description}
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', fontSize: '0.8rem', fontWeight: 600, paddingTop: 6 }}>
                        <span>
                          {hasMocks
                            ? `${exam.activeCategoriesCount}/${exam.categories.length} active`
                            : `${exam.categories.length} ${exam.categories.length === 1 ? 'category' : 'categories'}`}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {hasMocks ? 'Open Exam' : 'View Categories'} <ArrowRight size={14} aria-hidden="true" />
                        </span>
                      </div>
                    </button>
                  );
                })}

                {showViewAllExams && (
                  <button
                    type="button"
                    className="clay-box cat-card cat-view-all"
                    onClick={() => allCatsDialogRef.current?.showModal()}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
                      <span className="clay-mini-ui">All Exams</span>
                      <span className="clay-mini-ui">{filteredExamGroups.length} total</span>
                    </div>
                    <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.1 }}>
                        View All Exams →
                      </div>
                      <div className="clay-muted" style={{ fontSize: '0.85rem', lineHeight: 1.45 }}>
                        Open all {filteredExamGroups.length} matching exams including {filteredExamGroups.length - 5} more in one popup.
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', fontSize: '0.8rem', fontWeight: 600, paddingTop: 6 }}>
                      <span>+{filteredExamGroups.length - 5} more</span>
                      <span>Open Popup</span>
                    </div>
                  </button>
                )}
              </div>
            )
          ) : (
            /* Sub-category Cards inside the selected Exam */
            filteredSubCategories.length === 0 ? (
              <div className="clay-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <p style={{ marginBottom: 14 }}>
                  {searchQuery
                    ? `No categories inside ${activeExam.name} matched "${searchQuery}".`
                    : `No sub-categories have been added under ${activeExam.name} yet.`}
                </p>
                {searchQuery ? (
                  <button type="button" onClick={() => setSearchQuery('')} className="btn btn-ink btn-sm">
                    <RefreshCw size={14} /> Show All in {activeExam.name}
                  </button>
                ) : (
                  <Link href="/submit-mock" className="btn btn-ink btn-sm">
                    + Submit {activeExam.name} Paper
                  </Link>
                )}
              </div>
            ) : (
              <div className="category-grid">
                {displayedSubCategories.map((category, idx) => (
                  <CategoryCard
                    key={`${category.group}-${category.id}`}
                    category={category}
                    mockCount={categoryCounts[`${category.group}::${category.id}`] || 0}
                    loading={loading}
                    pattern={resolvePatternForCategory(category, examPatterns)}
                    colorIndex={idx}
                  />
                ))}

                {showViewAllSubs && (
                  <button
                    type="button"
                    className="clay-box cat-card cat-view-all"
                    onClick={() => allCatsDialogRef.current?.showModal()}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
                      <span className="clay-mini-ui">{activeExam.name}</span>
                      <span className="clay-mini-ui">{filteredSubCategories.length} total</span>
                    </div>
                    <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.1 }}>
                        View All Categories →
                      </div>
                      <div className="clay-muted" style={{ fontSize: '0.85rem', lineHeight: 1.45 }}>
                        Open all {filteredSubCategories.length} categories inside {activeExam.name} including {filteredSubCategories.length - 5} more.
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', fontSize: '0.8rem', fontWeight: 600, paddingTop: 6 }}>
                      <span>+{filteredSubCategories.length - 5} more</span>
                      <span>Open Popup</span>
                    </div>
                  </button>
                )}
              </div>
            )
          )}

          {/* Direct Matching Categories when searching at top level */}
          {!activeExam && normalizedQuery && filteredSubCategories.length > 0 && (
            <div style={{ marginTop: 34 }}>
              <h3 style={{ marginBottom: 14 }}>Matching Post Categories ({filteredSubCategories.length})</h3>
              <div className="category-grid">
                {filteredSubCategories.slice(0, 6).map((category, idx) => (
                  <CategoryCard
                    key={`search-${category.group}-${category.id}`}
                    category={category}
                    mockCount={categoryCounts[`${category.group}::${category.id}`] || 0}
                    loading={loading}
                    pattern={resolvePatternForCategory(category, examPatterns)}
                    colorIndex={idx}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Direct Search Matching Shift Papers */}
          {normalizedQuery && searchMatchingMocks.length > 0 && (
            <div style={{ marginTop: 34 }}>
              <h3 style={{ marginBottom: 14 }}>Matching Shift Papers ({searchMatchingMocks.length})</h3>
              <div className="category-grid">
                {searchMatchingMocks.map((mock) => {
                  const isSectional = mock.mockType === 'SECTIONAL';
                  return (
                    <div key={mock.id} className="clay-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                      <div style={{ display: 'grid', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span className={`chip ${isSectional ? 'is-mint' : 'is-blue'}`}>
                            {isSectional ? `Sectional (${mock.durationMinutes}m)` : `Full-Length (${formatDurationShort(mock.durationMinutes)})`}
                          </span>
                          <span style={{ fontSize: '0.76rem', color: 'var(--ink-meta)' }}>{mock.examYear}</span>
                        </div>
                        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem', fontWeight: 600 }}>{mock.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-meta)', display: 'flex', gap: 10 }}>
                          <span>{mock.totalQuestions} Qs</span>
                          <span>{mock.durationMinutes} min</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Lock size={11} /> {mock.rules?.noSectionSwitch === false ? 'Switchable' : 'Locked'}
                          </span>
                        </div>
                      </div>
                      <Link href={`/test/${mock.id}`} className="btn btn-sky btn-sm" style={{ width: '100%' }}>
                        Start Test <ArrowRight size={14} />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. Success Stories 3D Focus Carousel (Right before Reviews) */}
      <section className="band band-lavender" id="home-stories">
        <div className="container" style={{ display: 'grid', gap: 22 }}>
          <div style={{ textAlign: 'center', display: 'grid', gap: 8 }}>
            <span className="chip is-blue" style={{ margin: '0 auto' }}>Selected Aspirants</span>
            <h2 className="section-title">Success Stories</h2>
            <p className="lead" style={{ margin: '0 auto' }}>Proven mock routines and verified ranks from selected candidates.</p>
          </div>

          <SuccessStoriesCarousel stories={stories} />
        </div>
      </section>

      {/* 5. Moving Reviews Marquee (Just before Footer — live API + write modal) */}
      <TestimonialsSection />

      {/* View All Exams / Sub-Categories Native <dialog> Popup */}
      <dialog ref={allCatsDialogRef} className="app-dialog" aria-labelledby="allCatsTitle">
        <div className="dialog-inner">
          <div className="dialog-head">
            <div>
              <h3 id="allCatsTitle" style={{ margin: 0, fontSize: '1.3rem' }}>
                {activeExam ? `All ${activeExam.name} Categories` : 'All Exams'}
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
                {activeExam
                  ? `Showing all ${filteredSubCategories.length} categories inside ${activeExam.name}.`
                  : `Showing all ${filteredExamGroups.length} available exam groups.`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-chip btn-sm"
              onClick={() => allCatsDialogRef.current?.close()}
            >
              ✕
            </button>
          </div>
          <div className="dialog-body">
            <div className="category-grid">
              {activeExam
                ? filteredSubCategories.map((category, idx) => (
                    <CategoryCard
                      key={`all-${category.group}-${category.id}`}
                      category={category}
                      mockCount={categoryCounts[`${category.group}::${category.id}`] || 0}
                      loading={loading}
                      pattern={resolvePatternForCategory(category, examPatterns)}
                      colorIndex={idx}
                      onNavigate={() => allCatsDialogRef.current?.close()}
                    />
                  ))
                : filteredExamGroups.map((exam, idx) => {
                    const hasMocks = exam.totalMocks > 0;
                    const hueClass = CLAY_CLASSES[idx % CLAY_CLASSES.length];
                    return (
                      <button
                        key={`all-exam-${exam.key}`}
                        type="button"
                        className={`clay-box cat-card exam-group-card ${hueClass}`}
                        onClick={() => {
                          allCatsDialogRef.current?.close();
                          setSelectedExamKey(exam.key);
                          setSearchQuery('');
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
                          <span className="clay-mini-ui">{exam.badge}</span>
                          <span className="clay-mini-ui">
                            {hasMocks ? `${exam.totalMocks} ${exam.totalMocks === 1 ? 'mock' : 'mocks'}` : 'No mocks'}
                          </span>
                        </div>
                        <div style={{ display: 'grid', gap: 6, width: '100%' }}>
                          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, lineHeight: 1.15, color: 'inherit' }}>
                            {exam.name}
                          </div>
                          <div className="clay-muted" style={{ fontSize: '0.84rem', lineHeight: 1.45 }}>
                            {exam.description}
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', fontSize: '0.8rem', fontWeight: 600, paddingTop: 6 }}>
                          <span>
                            {hasMocks
                              ? `${exam.activeCategoriesCount}/${exam.categories.length} active`
                              : `${exam.categories.length} ${exam.categories.length === 1 ? 'category' : 'categories'}`}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            {hasMocks ? 'Open Exam' : 'View Categories'} <ArrowRight size={14} aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
