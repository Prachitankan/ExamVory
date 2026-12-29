'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Flame,
  Award,
  CheckCircle2,
  Clock,
  RotateCcw,
  ExternalLink,
  PlayCircle,
  FileText,
  User,
  ShieldCheck,
  TrendingUp,
  Target,
  Sparkles,
  Search,
  Filter,
  Calendar,
  Lock,
  ChevronRight,
  LogOut,
  ArrowRight,
  Layers
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchApi } from '../../utils/api';
import { DSSSB_EXAM_CATEGORIES } from '../../utils/categories';

export default function CandidateDashboardPage() {
  const router = useRouter();
  const { user, token, logout, loading: authLoading, authTransition, completeAuthTransition } = useAuth();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtering states
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'ATTEMPTED' | 'UNATTEMPTED'

  const isLoggingOut = authTransition?.mode === 'logout';

  useEffect(() => {
    if (!authLoading && !user && !isLoggingOut) {
      router.replace('/login');
    }
  }, [user, authLoading, isLoggingOut, router]);

  useEffect(() => {
    if (user) {
      loadDashboard();
    }
  }, [user?.id]);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchApi('/user/dashboard');
      setDashboardData(data);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
      setError(err.message || 'Could not load dashboard data. Please try again.');
    } finally {
      setLoading(false);
      completeAuthTransition();
    }
  };

  if (authLoading || (loading && !dashboardData)) {
    return (
      <div className="container" style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#818cf8', fontWeight: 700 }}>
          <div style={{ fontSize: '2rem', marginBottom: 12 }}>⚡</div>
          Loading your candidate dashboard and mock shift series...
        </div>
      </div>
    );
  }

  const streak = dashboardData?.streak || { currentStreak: 0, longestStreak: 0, isActiveToday: false };
  const performance = dashboardData?.performance || {};
  const examWiseSeries = dashboardData?.examWiseSeries || [];
  const seriesSummary = dashboardData?.seriesSummary || {};

  // Filter the series and mocks according to user selection
  const filteredSeries = examWiseSeries
    .map((series) => {
      if (selectedCategory !== 'ALL' && series.categoryName !== selectedCategory) {
        return null;
      }

      let mocks = series.mocks;

      if (filterType === 'ATTEMPTED') {
        mocks = mocks.filter((m) => m.isAttempted);
      } else if (filterType === 'UNATTEMPTED') {
        mocks = mocks.filter((m) => !m.isAttempted);
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        mocks = mocks.filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q) ||
            String(m.examYear).includes(q)
        );
      }

      if (mocks.length === 0) return null;

      return {
        ...series,
        mocks
      };
    })
    .filter(Boolean);

  return (
    <div style={{ minHeight: '85vh', paddingBottom: 60 }}>
      {/* Top Welcome & Candidate Profile Hero */}
      <section
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          background: 'rgba(255, 255, 255, 0.52)',
          backdropFilter: 'blur(14px)',
          padding: '36px 0 28px 0'
        }}
      >
        <div className="container">
          {/* Admin Banner if Admin views this dashboard */}
          {user?.role === 'admin' && (
            <div
              style={{
                marginBottom: 20,
                padding: '12px 18px',
                borderRadius: 14,
                background: 'rgba(147, 51, 234, 0.08)',
                border: '1px solid rgba(147, 51, 234, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#7e22ce', fontSize: '0.88rem' }}>
                <ShieldCheck size={20} color="#9333ea" />
                <span>
                  <strong>Administrator Account Active:</strong> You are viewing the candidate dashboard experience.
                </span>
              </div>
              <Link
                href="/admin"
                className="btn btn-primary btn-sm"
                style={{
                  background: 'linear-gradient(135deg, #9333ea, #a855f7)',
                  borderColor: '#a855f7',
                  fontWeight: 700
                }}
              >
                <span>Go to Admin Panel Control Center →</span>
              </Link>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 24
            }}
          >
            {/* Candidate Identity Profile */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: 22,
                  background: 'linear-gradient(135deg, #4f46e5, #0284c7)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.8rem',
                  fontWeight: 800,
                  fontFamily: 'Outfit',
                  boxShadow: '0 4px 16px rgba(79, 70, 229, 0.25)',
                  flexShrink: 0
                }}
              >
                {user?.avatar || (user?.name ? user.name[0].toUpperCase() : 'U')}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
                  <h1
                    style={{
                      fontSize: 'clamp(1.5rem, 3.5vw, 2rem)',
                      fontWeight: 800,
                      fontFamily: 'Outfit',
                      color: 'var(--text-main)',
                      margin: 0
                    }}
                  >
                    {user?.name || 'Aspirant'}
                  </h1>

                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 999,
                      background: 'rgba(5, 150, 105, 0.1)',
                      border: '1px solid rgba(5, 150, 105, 0.3)',
                      color: '#059669',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <CheckCircle2 size={12} />
                    Verified Aspirant
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '0.86rem',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    flexWrap: 'wrap'
                  }}
                >
                  <span>📧 {user?.email}</span>
                  {user?.mobile && <span>📱 {user.mobile}</span>}
                  <span style={{ color: '#4f46e5', fontWeight: 600 }}>🎯 {user?.targetExam || 'DSSSB Combined'}</span>
                </div>
              </div>
            </div>

            {/* Daily Attempt Streak Widget */}
            <div
              className="clay-card"
              style={{
                padding: '16px 22px',
                borderRadius: 18,
                background: streak.currentStreak > 0
                  ? 'linear-gradient(135deg, rgba(217, 119, 6, 0.08), #ffffff)'
                  : '#ffffff',
                border: streak.currentStreak > 0
                  ? '1px solid rgba(217, 119, 6, 0.35)'
                  : '1px solid var(--border-subtle)',
                boxShadow: streak.currentStreak > 0
                  ? '0 4px 16px rgba(217, 119, 6, 0.12)'
                  : '0 4px 16px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                alignItems: 'center',
                gap: 16
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 16,
                  background: streak.currentStreak > 0
                    ? 'rgba(217, 119, 6, 0.15)'
                    : '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: streak.currentStreak > 0 ? '#d97706' : '#94a3b8'
                }}
              >
                <Flame size={28} />
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span
                    style={{
                      fontSize: '1.8rem',
                      fontWeight: 800,
                      fontFamily: 'Outfit',
                      color: streak.currentStreak > 0 ? '#d97706' : 'var(--text-main)',
                      lineHeight: 1
                    }}
                  >
                    {streak.currentStreak}
                  </span>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {streak.currentStreak === 1 ? 'Day Streak' : 'Days Streak'}
                  </span>
                </div>

                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {streak.isActiveToday ? (
                    <span style={{ color: '#059669', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <CheckCircle2 size={12} /> Test Completed Today!
                    </span>
                  ) : (
                    <span>Record: {streak.longestStreak} days longest</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Performance Overview Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 14,
              marginTop: 26
            }}
          >
            <div
              className="clay-card"
              style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Mocks Attempted
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#4f46e5', fontFamily: 'Outfit', marginTop: 4 }}>
                {performance.totalAttemptedMocks || 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                {seriesSummary.overallCompletionPercentage || 0}% Catalog Progress
              </div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Average Score
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0284c7', fontFamily: 'Outfit', marginTop: 4 }}>
                {performance.averageScore || 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Across all attempts</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Highest Score
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', fontFamily: 'Outfit', marginTop: 4 }}>
                {performance.bestScore || 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Personal Best</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Average Accuracy
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit', marginTop: 4 }}>
                {performance.averageAccuracy || 0}%
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Negative avoidance</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Time Invested
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#e11d48', fontFamily: 'Outfit', marginTop: 4 }}>
                {performance.totalTimeSpentMinutes || 0}m
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>CBT Shift Practice</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area: Added Test Series Exam Wise */}
      <section style={{ padding: '30px 0' }}>
        <div className="container">
          <div className="attempted-block">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              marginBottom: 20
            }}
          >
            <div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: '0 0 4px 0' }}>
                Exam-Wise Test Series Catalog
              </h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0 }}>
                Review attempted test scores, analyze results, reattempt shift drills, or attempt fresh papers.
              </p>
            </div>

            {/* Filter buttons for Attempted vs Unattempted */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                onClick={() => setFilterType('ALL')}
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: filterType === 'ALL' ? '1px solid #4338ca' : '1px solid var(--border-subtle)',
                  background: filterType === 'ALL' ? '#4f46e5' : '#f1f5f9',
                  color: filterType === 'ALL' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                All Papers ({seriesSummary.totalMocks || 0})
              </button>

              <button
                onClick={() => setFilterType('ATTEMPTED')}
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: filterType === 'ATTEMPTED' ? '1px solid #047857' : '1px solid var(--border-subtle)',
                  background: filterType === 'ATTEMPTED' ? '#059669' : '#f1f5f9',
                  color: filterType === 'ATTEMPTED' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                Attempted ({seriesSummary.attemptedMocks || 0})
              </button>

              <button
                onClick={() => setFilterType('UNATTEMPTED')}
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: filterType === 'UNATTEMPTED' ? '1px solid #0369a1' : '1px solid var(--border-subtle)',
                  background: filterType === 'UNATTEMPTED' ? '#0284c7' : '#f1f5f9',
                  color: filterType === 'UNATTEMPTED' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                Unattempted ({seriesSummary.unattemptedMocks || 0})
              </button>
            </div>
          </div>

          {/* Search & Category Pills Bar */}
          <div style={{ display: 'grid', gap: 14, marginBottom: 28 }}>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Search mock papers by exam name, post code, or year..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 16px 12px 42px',
                  borderRadius: 14,
                  border: '1px solid var(--border-medium)',
                  background: '#ffffff',
                  color: 'var(--text-main)',
                  fontSize: '0.9rem',
                  outline: 'none'
                }}
              />
              <Search
                size={18}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#4f46e5' }}
              />
            </div>

            {/* Category selection pills */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                overflowX: 'auto',
                paddingBottom: 6,
                scrollbarWidth: 'thin'
              }}
            >
              <button
                onClick={() => setSelectedCategory('ALL')}
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  border: selectedCategory === 'ALL' ? '1px solid #4338ca' : '1px solid var(--border-subtle)',
                  background: selectedCategory === 'ALL' ? '#4f46e5' : '#ffffff',
                  color: selectedCategory === 'ALL' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                All Categories ({examWiseSeries.length})
              </button>

              {examWiseSeries.map((series) => (
                <button
                  key={series.categoryName}
                  onClick={() => setSelectedCategory(series.categoryName)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    border: selectedCategory === series.categoryName ? '1px solid #4338ca' : '1px solid var(--border-subtle)',
                    background: selectedCategory === series.categoryName ? '#4f46e5' : '#ffffff',
                    color: selectedCategory === series.categoryName ? '#ffffff' : 'var(--text-muted)'
                  }}
                >
                  {series.categoryName} ({series.attemptedCount}/{series.totalMocks})
                </button>
              ))}
            </div>
          </div>

          {/* Exam Series Lists */}
          {filteredSeries.length === 0 ? (
            <div
              className="clay-card"
              style={{
                textAlign: 'center',
                padding: '50px 24px',
                borderRadius: 18,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: 12 }}>🔍</div>
              <h3 style={{ fontSize: '1.2rem', color: 'var(--text-main)', marginBottom: 8, fontFamily: 'Outfit', fontWeight: 800 }}>
                No Mock Papers Found
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: '0 auto 16px auto', maxWidth: 420 }}>
                No mock test papers matched the selected category and filter criteria.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory('ALL');
                  setFilterType('ALL');
                  setSearchQuery('');
                }}
                className="btn btn-soft btn-sm"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 36 }}>
              {filteredSeries.map((series) => (
                <div key={series.categoryName}>
                  {/* Category Section Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 16,
                      borderBottom: '1px solid var(--border-subtle)',
                      paddingBottom: 10
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: 'rgba(79, 70, 229, 0.1)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#4f46e5'
                        }}
                      >
                        <Layers size={18} />
                      </div>
                      <h3 style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: 0 }}>
                        {series.categoryName}
                      </h3>
                    </div>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      <span style={{ color: '#059669', fontWeight: 700 }}>{series.attemptedCount}</span> / {series.totalMocks} Completed ({series.completionPercentage}%)
                    </div>
                  </div>

                  {/* Cards Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                      gap: 20
                    }}
                  >
                    {series.mocks.map((mock) => {
                      const isSectional = mock.mockType === 'SECTIONAL';
                      const isAttempted = mock.isAttempted;
                      const attempt = mock.attemptDetails;

                      return (
                        <div
                          key={mock.id}
                          className="clay-card"
                          style={{
                            padding: '22px 20px',
                            borderRadius: 18,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            border: isAttempted
                              ? '1px solid rgba(5, 150, 105, 0.3)'
                              : isSectional
                              ? '1px solid rgba(2, 132, 199, 0.25)'
                              : '1px solid rgba(79, 70, 229, 0.25)',
                            background: '#ffffff',
                            position: 'relative',
                            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                          }}
                        >
                          <div>
                            {/* Badges Row */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: 12
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '3px 8px',
                                  borderRadius: 6,
                                  background: isSectional ? 'rgba(2, 132, 199, 0.1)' : 'rgba(79, 70, 229, 0.1)',
                                  color: isSectional ? '#0284c7' : '#4f46e5',
                                  border: isSectional ? '1px solid rgba(2, 132, 199, 0.25)' : '1px solid rgba(79, 70, 229, 0.25)'
                                }}
                              >
                                {isSectional ? '⚡ Sectional (24m)' : '⏱️ Full-Length (2h)'}
                              </span>

                              {isAttempted ? (
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    background: 'rgba(5, 150, 105, 0.1)',
                                    color: '#059669',
                                    border: '1px solid rgba(5, 150, 105, 0.3)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3
                                  }}
                                >
                                  <CheckCircle2 size={11} /> Attempted
                                </span>
                              ) : (
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    color: 'var(--text-muted)',
                                    background: '#f1f5f9',
                                    padding: '3px 8px',
                                    borderRadius: 6
                                  }}
                                >
                                  Not Attempted
                                </span>
                              )}
                            </div>

                            {/* Paper Title */}
                            <h4
                              style={{
                                fontSize: '1rem',
                                fontWeight: 800,
                                fontFamily: 'Outfit',
                                color: 'var(--text-main)',
                                margin: '0 0 8px 0',
                                lineHeight: 1.35
                              }}
                            >
                              {mock.title}
                            </h4>

                            {/* Specifications Row */}
                            <div
                              style={{
                                fontSize: '0.76rem',
                                color: 'var(--text-muted)',
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: 10,
                                marginBottom: 16
                              }}
                            >
                              <span>📝 {mock.totalQuestions} Questions</span>
                              <span>⏱️ {mock.durationMinutes} Min</span>
                              <span>📅 {mock.examYear} Shift</span>
                            </div>

                            {/* ATTEMPTED TEST: Latest Score & Performance Details */}
                            {isAttempted && attempt && (
                              <div
                                style={{
                                  padding: '12px 14px',
                                  borderRadius: 12,
                                  background: '#f8fafc',
                                  border: '1px solid rgba(5, 150, 105, 0.25)',
                                  marginBottom: 16
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>Your Latest Score:</span>
                                  <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#059669', fontFamily: 'Outfit' }}>
                                    {attempt.score} <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>/ {attempt.maxScore || 200}</span>
                                  </span>
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  <span>Accuracy: <strong style={{ color: '#d97706' }}>{attempt.accuracy}%</strong></span>
                                  <span>Estimated Rank: <strong style={{ color: '#0284c7' }}>AIR {attempt.rank}</strong></span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* ACTION BUTTONS (Two buttons for Attempted, One for Unattempted) */}
                          <div style={{ marginTop: 8 }}>
                            {isAttempted ? (
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                {/* Button 1: Check Result */}
                                <Link
                                  href={`/test/${mock.id}?result=true&attemptId=${attempt?.attemptId || ''}`}
                                  className="btn btn-soft btn-sm"
                                  style={{
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    justifyContent: 'center',
                                    borderColor: 'rgba(52, 211, 153, 0.4)',
                                    color: '#34d399'
                                  }}
                                >
                                  <FileText size={14} />
                                  <span>Check Result</span>
                                </Link>

                                {/* Button 2: Reattempt Test */}
                                <Link
                                  href={`/test/${mock.id}?reattempt=true`}
                                  className="btn btn-primary btn-sm"
                                  style={{
                                    fontSize: '0.82rem',
                                    fontWeight: 700,
                                    justifyContent: 'center'
                                  }}
                                >
                                  <RotateCcw size={14} />
                                  <span>Reattempt</span>
                                </Link>
                              </div>
                            ) : (
                              /* Non-attempted test: Attempt Now button */
                              <Link
                                href={`/test/${mock.id}`}
                                className="btn btn-primary btn-sm"
                                style={{
                                  width: '100%',
                                  fontSize: '0.86rem',
                                  fontWeight: 700,
                                  justifyContent: 'center'
                                }}
                              >
                                <PlayCircle size={15} />
                                <span>Attempt Now</span>
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
