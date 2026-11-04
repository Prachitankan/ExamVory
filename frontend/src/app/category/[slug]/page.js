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
import { getCategoryBySlug, DSSSB_EXAM_CATEGORIES } from '../../../utils/categories';
import { fetchApi } from '../../../utils/api';

export default function CategoryFormatSelectionPage({ params: propParams }) {
  const hookParams = useParams();
  const router = useRouter();
  const slug = propParams?.slug || hookParams?.slug;

  // Synchronous category resolution for SSR & client
  const category = useMemo(() => getCategoryBySlug(slug), [slug]);

  const [mocks, setMocks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (category) {
      loadCategoryMocks(category);
    }
  }, [category]);

  const loadCategoryMocks = async (cat) => {
    setLoading(true);
    try {
      const data = await fetchApi('/mocks');
      const allMocks = data.mocks || [];
      if (cat) {
        const catMocks = allMocks.filter(
          (m) =>
            m.category.toLowerCase() === cat.name.toLowerCase() ||
            m.category.toLowerCase().includes(cat.shortName.toLowerCase()) ||
            cat.name.toLowerCase().includes(m.category.toLowerCase())
        );
        setMocks(catMocks);
      } else {
        setMocks(allMocks);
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

  if (!category) {
    return (
      <div className="container" style={{ padding: '60px 0', minHeight: '60vh' }}>
        <div className="clay-card" style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center', padding: 40 }}>
          <h2 style={{ fontSize: '1.6rem', color: '#fff', marginBottom: 14 }}>Exam Category Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
            The requested DSSSB exam category "{slug}" could not be found in our catalog.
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
                    Full Mocks (2h)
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
                    Sectional (24m)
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
              Select either the complete 2-Hour Full-Length CBT simulation or the high-speed 24-minute Sectional drill.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 22
            }}
          >
            {/* Card 1: Full-Length Mock Tests */}
            <Link
              href={`/category/${category.slug}/full`}
              className="clay-card format-card format-full"
              style={{
                padding: '30px 26px',
                borderRadius: 20,
                border: '1px solid var(--border-subtle)',
                background: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
                overflow: 'hidden',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
              }}
            >
              {/* Top Accent Strip */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: 'linear-gradient(90deg, #4f46e5, #818cf8)'
                }}
              />

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 16,
                      background: 'rgba(79, 70, 229, 0.1)',
                      border: '1px solid rgba(79, 70, 229, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 10px rgba(79, 70, 229, 0.15)'
                    }}
                  >
                    <Timer size={28} color="#4f46e5" />
                  </div>

                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      padding: '5px 12px',
                      borderRadius: 999,
                      background: 'rgba(79, 70, 229, 0.1)',
                      border: '1px solid rgba(79, 70, 229, 0.3)',
                      color: '#4f46e5',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}
                  >
                    Comprehensive CBT
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '1.45rem',
                    fontWeight: 800,
                    fontFamily: 'Outfit',
                    color: 'var(--text-main)',
                    marginBottom: 8
                  }}
                >
                  Full-Length Mock Tests
                </h3>

                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: 20 }}>
                  Complete 2-Hour examination simulation covering all 5 core sections. Experience authentic TCS iON CBT exam pressure, strict sectional sequencing, and live rank estimation.
                </p>

                {/* Key Specifications */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginBottom: 24
                  }}
                >
                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Timer Duration</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#4f46e5', fontFamily: 'Outfit' }}>
                      120 Min (2 Hours)
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Total Questions</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                      100 Questions (5 Sec)
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Section Swapping</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#d97706', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Lock size={13} /> Strict Lock
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Negative Marking</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#e11d48', fontFamily: 'Outfit' }}>
                      -0.25 Marks
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 18px',
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #4f46e5, #4338ca)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  color: '#ffffff',
                  boxShadow: '0 4px 14px rgba(79, 70, 229, 0.3)'
                }}
              >
                <span>View Full-Length Mocks ({fullMocks.length})</span>
                <ArrowRight size={18} />
              </div>
            </Link>

            {/* Card 2: Sectional Mock Tests */}
            <Link
              href={`/category/${category.slug}/sectional`}
              className="clay-card format-card format-sectional"
              style={{
                padding: '30px 26px',
                borderRadius: 20,
                border: '1px solid var(--border-subtle)',
                background: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
                overflow: 'hidden',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
              }}
            >
              {/* Top Accent Strip */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: 'linear-gradient(90deg, #0284c7, #38bdf8)'
                }}
              />

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 16,
                      background: 'rgba(2, 132, 199, 0.1)',
                      border: '1px solid rgba(2, 132, 199, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 10px rgba(2, 132, 199, 0.15)'
                    }}
                  >
                    <Zap size={28} color="#0284c7" />
                  </div>

                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      padding: '5px 12px',
                      borderRadius: 999,
                      background: 'rgba(2, 132, 199, 0.1)',
                      border: '1px solid rgba(2, 132, 199, 0.3)',
                      color: '#0284c7',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}
                  >
                    Speed Drill (20+20)
                  </span>
                </div>

                <h3
                  style={{
                    fontSize: '1.45rem',
                    fontWeight: 800,
                    fontFamily: 'Outfit',
                    color: 'var(--text-main)',
                    marginBottom: 8
                  }}
                >
                  Sectional Mock Tests
                </h3>

                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: 20 }}>
                  24-Minute high-velocity drills divided into two 20-question sections (Part 1 & Part 2). Strict section sequencing: Part 2 unlocks only after submitting Part 1.
                </p>

                {/* Key Specifications */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginBottom: 24
                  }}
                >
                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Timer Duration</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0284c7', fontFamily: 'Outfit' }}>
                      24 Minutes Total
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Part Structure</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                      2 Parts (20 + 20 Qs)
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Part Transition</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#059669', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={13} /> Submit P1 to open P2
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Negative Marking</div>
                    <div style={{ fontSize: '1rem', fontWeight: 800, color: '#e11d48', fontFamily: 'Outfit' }}>
                      -0.25 Marks
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 18px',
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  color: '#ffffff',
                  boxShadow: '0 4px 14px rgba(2, 132, 199, 0.3)'
                }}
              >
                <span>View Sectional Mocks ({sectionalMocks.length})</span>
                <ArrowRight size={18} />
              </div>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
