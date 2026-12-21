'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Award,
  Layers,
  Users,
  Calendar,
  ArrowRight,
  TrendingUp,
  FileCheck2,
  Sparkles,
  HelpCircle,
  Calculator,
  RefreshCw,
  Zap,
  ChevronDown,
  Lock,
  Timer,
  BookOpen
} from 'lucide-react';
import { fetchApi } from '../utils/api';
import { ALL_EXAM_CATEGORIES, ALL_EXAM_GROUPS, DSSSB_EXAM_CATEGORIES, mockMatchesCategory } from '../utils/categories';
import { resolvePatternForCategory, formatDurationShort } from '../utils/patterns';
import CategoryCard from '../components/CategoryCard';
import TestimonialsSection from '../components/TestimonialsSection';

export default function HomePage() {
  const [mocks, setMocks] = useState([]);
  const [examPatterns, setExamPatterns] = useState([]);
  const [loading, setLoading] = useState(true);

  // Group & Search filters
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Initial load
  useEffect(() => {
    loadMocks();
  }, []);

  const loadMocks = async () => {
    setLoading(true);
    try {
      const [mocksData, patternsData] = await Promise.all([
        fetchApi('/mocks'),
        fetchApi('/exam-patterns').catch(() => ({ patterns: [] }))
      ]);
      setMocks(mocksData.mocks || []);
      setExamPatterns(patternsData?.patterns || []);
    } catch (err) {
      console.error('Failed to load mocks from backend:', err);
    } finally {
      setLoading(false);
    }
  };

  // Combined categories: Predefined + any custom categories active in database
  const allAvailableCategories = useMemo(() => {
    const list = [...ALL_EXAM_CATEGORIES];
    const existingNames = new Set(list.map(c => c.name.toLowerCase()));

    mocks.forEach(m => {
      const alreadyMatched = list.some(c => mockMatchesCategory(m, c));
      if (m.category && !alreadyMatched && !existingNames.has(m.category.toLowerCase())) {
        existingNames.add(m.category.toLowerCase());
        const slug = m.category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        list.push({
          id: slug,
          slug,
          group: m.exam || 'OTHER',
          name: m.category,
          shortName: m.category,
          department: `${m.exam || 'Competitive'} Examination`,
          postCodes: 'Live CBT Mock Paper',
          cadre: 'Official Mock Series',
          description: `Custom practice mock tests and sectional drills for ${m.category}.`,
          accentColor: '#4f46e5',
          badgeColor: 'rgba(79, 70, 229, 0.2)',
          icon: 'BookOpen',
          totalVacancies: 'Live Catalog'
        });
      }
    });

    return list;
  }, [mocks]);

  // Category counts dictionary matching both category & targetCategories safely
  const categoryCounts = useMemo(() => {
    const counts = {};
    allAvailableCategories.forEach(cat => {
      counts[cat.name] = mocks.filter(m => mockMatchesCategory(m, cat)).length;
    });
    return counts;
  }, [mocks, allAvailableCategories]);

  // Filtered categories based on selected group & search
  const filteredCategories = useMemo(() => {
    let result = allAvailableCategories;

    if (selectedGroup !== 'ALL') {
      result = result.filter(c => c.group === selectedGroup);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          (c.department && c.department.toLowerCase().includes(q)) ||
          (c.postCodes && c.postCodes.toLowerCase().includes(q)) ||
          (c.cadre && c.cadre.toLowerCase().includes(q))
      );
    }

    return result;
  }, [allAvailableCategories, selectedGroup, searchQuery]);

  // Matching mock tests if user searches specifically for a paper title, shift, etc.
  const searchMatchingMocks = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return mocks.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.shift && m.shift.toLowerCase().includes(q)) ||
        (m.examYear && String(m.examYear).includes(q)) ||
        (m.description && m.description.toLowerCase().includes(q))
    );
  }, [mocks, searchQuery]);

  // Featured shift showcase (1 mock per category for overview)
  const featuredCategoryMocks = useMemo(() => {
    const map = new Map();
    const sorted = [...mocks].sort((a, b) => (b.attemptsFull || 0) - (a.attemptsFull || 0));
    sorted.forEach((m) => {
      if (!map.has(m.category)) {
        map.set(m.category, m);
      }
    });
    return Array.from(map.values()).slice(0, 6);
  }, [mocks]);

  const resetSearch = () => {
    setSearchQuery('');
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="eyebrow">
                <Zap size={14} color="#818cf8" />
                <span>All India CBT Mock Platform • DSSSB • SSC • Railways • Banking</span>
              </div>

              <h1>
                Master Real Exam Shifts with <span>High-Precision Mocks</span>
              </h1>

              <p>
                Practice authentic previous year question papers (PYQs). Choose your Target Exam across DSSSB, SSC, Railways, and Banking to attempt Full-Length CBT mocks or targeted Sectional drills with official timers and negative marking.
              </p>

              <div className="hero-actions">
                <a href="#exam-categories" className="btn btn-primary">
                  <span>Explore Exam Categories</span>
                  <ArrowRight size={18} />
                </a>

                <Link href="/calculator" className="btn btn-soft">
                  <Calculator size={18} color="#38bdf8" />
                  <span>Rank & Marks Calculator</span>
                </Link>
              </div>

              <div className="hero-note">
                <CheckCircle2 size={16} color="#34d399" />
                <span>100% Free PYQ Papers • Bilingual English + हिन्दी • Official CBT Pattern</span>
              </div>
            </div>

            {/* Visual Stats Panel */}
            <div className="hero-visual">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 14
                }}
              >
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.08), rgba(59, 130, 246, 0.04))',
                    padding: 20,
                    borderRadius: 16,
                    border: '1px solid rgba(79, 70, 229, 0.2)'
                  }}
                >
                  <Timer size={22} color="var(--primary)" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                    120 Min
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Full-Length Mocks (2 Hours)
                  </div>
                </div>

                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.08), rgba(5, 150, 105, 0.04))',
                    padding: 20,
                    borderRadius: 16,
                    border: '1px solid rgba(2, 132, 199, 0.2)'
                  }}
                >
                  <Clock size={22} color="#0284c7" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                    20-25 Qs
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Subject Sectional Drills
                  </div>
                </div>

                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(5, 150, 105, 0.08), rgba(59, 130, 246, 0.04))',
                    padding: 20,
                    borderRadius: 16,
                    border: '1px solid rgba(5, 150, 105, 0.2)'
                  }}
                >
                  <Lock size={22} color="#059669" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                    Real Rules
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    CBT Sequencing & Timers
                  </div>
                </div>

                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.08), rgba(225, 29, 72, 0.04))',
                    padding: 20,
                    borderRadius: 16,
                    border: '1px solid rgba(217, 119, 6, 0.2)'
                  }}
                >
                  <TrendingUp size={22} color="#d97706" style={{ marginBottom: 8 }} />
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                    Strict
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Official Negative Marking
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Category Selection Section */}
      <section id="exam-categories" className="section" style={{ paddingTop: 30 }}>
        <div className="container">
          <div className="section-heading">
            <span className="status-pill">
              <Layers size={14} />
              Target Exam Selection
            </span>
            <h2 style={{ marginTop: 10 }}>Select Your Target Competitive Examination</h2>
            <p>
              Choose your exam category across DSSSB, SSC, Railways, Banking, or Subject Drills to practice authentic Full-Length papers and sectional tests.
            </p>
          </div>

          {/* Exam Group Tab Filter Pills */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              justifyContent: 'center',
              marginBottom: 24
            }}
          >
            {ALL_EXAM_GROUPS.map((grp) => {
              const isSelected = selectedGroup === grp.key;
              return (
                <button
                  key={grp.key}
                  onClick={() => setSelectedGroup(grp.key)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 999,
                    border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-medium)',
                    background: isSelected ? 'var(--primary)' : '#ffffff',
                    color: isSelected ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    boxShadow: isSelected ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>

          {/* Search Bar on Exam Name & Categories */}
          <div
            className="clay-card"
            style={{
              marginBottom: 28,
              padding: '16px 20px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 14,
              alignItems: 'center'
            }}
          >
            <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
              <input
                type="text"
                placeholder="Search target exam name or post (e.g. ASO, Warder, TGT, LDC, Patwari, MTS)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="filter-input"
                style={{ paddingLeft: 42, width: '100%' }}
              />
              <Search
                size={18}
                style={{
                  position: 'absolute',
                  left: 14,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#818cf8'
                }}
              />
              {searchQuery && (
                <button
                  onClick={resetSearch}
                  style={{
                    position: 'absolute',
                    right: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    fontSize: '0.85rem'
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {searchQuery && (
              <button
                onClick={resetSearch}
                className="btn btn-soft btn-sm"
                style={{ fontSize: '0.82rem' }}
              >
                <RefreshCw size={14} />
                <span>Reset Search</span>
              </button>
            )}
          </div>

          {/* Category Selection Cards Grid */}
          <div style={{ marginBottom: 40 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16
              }}
            >
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                {searchQuery
                  ? `Matching Exam Categories (${filteredCategories.length})`
                  : (selectedGroup === 'ALL'
                      ? `All Competitive Exam Categories (${filteredCategories.length})`
                      : `${ALL_EXAM_GROUPS.find(g => g.key === selectedGroup)?.label} Categories (${filteredCategories.length})`)}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Coloured exams have live mocks • Dull exams have no mocks yet
              </div>
            </div>

            {filteredCategories.length === 0 ? (
              <div className="clay-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <p style={{ color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
                  No exam categories found matching "{searchQuery}".
                </p>
                <button onClick={resetSearch} className="btn btn-primary btn-sm">
                  Show All Categories
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                  gap: 20
                }}
              >
                {filteredCategories.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    mockCount={categoryCounts[category.name] || 0}
                    loading={loading}
                    pattern={resolvePatternForCategory(category, examPatterns)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Specific Search Results (if searching for a shift or paper title) */}
          {searchQuery && searchMatchingMocks.length > 0 && (
            <div style={{ marginTop: 40, marginBottom: 40 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16
                }}
              >
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                  Matching Shift Papers ({searchMatchingMocks.length})
                </div>
                <div style={{ fontSize: '0.82rem', color: '#0284c7' }}>
                  Direct Mock Simulation
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                  gap: 18
                }}
              >
                {searchMatchingMocks.map((mock) => {
                  const isSectional = mock.mockType === 'SECTIONAL';
                  return (
                    <div
                      key={mock.id}
                      className="clay-card"
                      style={{
                        padding: 22,
                        borderRadius: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        border: isSectional
                          ? '1px solid rgba(2, 132, 199, 0.3)'
                          : '1px solid rgba(79, 70, 229, 0.3)'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: isSectional ? 'rgba(2, 132, 199, 0.1)' : 'rgba(79, 70, 229, 0.1)',
                              color: isSectional ? '#0284c7' : 'var(--primary)',
                              border: isSectional ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid rgba(79, 70, 229, 0.25)'
                            }}
                          >
                            {isSectional ? `⚡ Sectional (${mock.durationMinutes}m)` : `⏱️ Full-Length (${formatDurationShort(mock.durationMinutes)})`}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {mock.examYear} Shift
                          </span>
                        </div>

                        <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', fontFamily: 'Outfit', marginBottom: 8 }}>
                          {mock.title}
                        </h4>

                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', gap: 10, marginBottom: 16 }}>
                          <span>📝 {mock.totalQuestions} Qs</span>
                          <span>⏱️ {mock.durationMinutes} Min</span>
                          <span>🎯 {mock.markingScheme?.incorrect ?? -0.25} Neg</span>
                        </div>
                      </div>

                      <Link
                        href={`/test/${mock.id}`}
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%', justifyContent: 'center', fontWeight: 700 }}
                      >
                        Start Test Simulation
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Featured PYQ Shifts Showcase */}
          {!searchQuery && (
            <div style={{ marginTop: 20 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                  flexWrap: 'wrap',
                  gap: 10
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: 0 }}>
                    Featured Shift PYQs Across Exams
                  </h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                    Quick access to genuine shifts with strict section locking and -0.25 negative marking.
                  </p>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 600 }}>
                  Showing top shifts
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                  gap: 20
                }}
              >
                {featuredCategoryMocks.map((mock) => {
                  const isSectional = mock.mockType === 'SECTIONAL';
                  return (
                    <div
                      key={mock.id}
                      className="clay-card mock-card"
                      style={{
                        padding: 22,
                        borderRadius: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: isSectional ? 'rgba(2, 132, 199, 0.1)' : 'rgba(79, 70, 229, 0.1)',
                              color: isSectional ? '#0284c7' : 'var(--primary)',
                              border: isSectional ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid rgba(79, 70, 229, 0.25)'
                            }}
                          >
                            {isSectional ? `⚡ Sectional (${mock.durationMinutes} Min)` : `⏱️ Full-Length (${mock.durationMinutes} Min)`}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                            {mock.examYear} Shift
                          </span>
                        </div>

                        <h4
                          style={{
                            fontSize: '1.02rem',
                            fontWeight: 700,
                            color: 'var(--text-main)',
                            fontFamily: 'Outfit',
                            marginBottom: 6,
                            lineHeight: 1.35
                          }}
                        >
                          {mock.title}
                        </h4>

                        <div style={{ fontSize: '0.78rem', color: '#0284c7', fontWeight: 600, marginBottom: 10 }}>
                          {mock.category}
                        </div>

                        <p
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--text-muted)',
                            lineHeight: 1.5,
                            marginBottom: 14,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {mock.description}
                        </p>

                        <div
                          style={{
                            display: 'flex',
                            gap: 10,
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: '#f8fafc',
                            border: '1px solid var(--border-subtle)',
                            fontSize: '0.74rem',
                            color: 'var(--text-main)',
                            marginBottom: 16
                          }}
                        >
                          <span>⏱️ {mock.durationMinutes} Min</span>
                          <span>📝 {mock.totalQuestions} Qs</span>
                          <span>🎯 {mock.markingScheme?.incorrect ?? -0.25}</span>
                          <span style={{ color: '#d97706', marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 3 }}>
                            <Lock size={11} /> {mock.rules?.noSectionSwitch === false ? 'Switchable' : 'Locked'}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/test/${mock.id}`}
                        className="btn btn-primary"
                        style={{ width: '100%', justifyContent: 'center', fontSize: '0.86rem', fontWeight: 700 }}
                      >
                        <span>Start Test Simulation</span>
                        <ArrowRight size={15} />
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Testimonials & Real Aspirant Reviews Section */}
      <TestimonialsSection />
    </div>
  );
}
