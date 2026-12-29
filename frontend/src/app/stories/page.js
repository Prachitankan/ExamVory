'use client';

import React, { useState, useEffect } from 'react';
import {
  Award,
  Sparkles,
  CheckCircle2,
  BookOpen,
  TrendingUp,
  Target,
  ArrowRight,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import Link from 'next/link';

export default function StoriesPage() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await fetchApi('/stories');
        setStories(data.stories || []);
      } catch (err) {
        console.error('Failed to load success stories:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="section">
      <div className="container">
        {/* Header */}
        <div className="section-heading">
          <div className="eyebrow">
            <Award size={14} color="#818cf8" />
            <span>Hall of Fame & Strategies</span>
          </div>
          <h2>Aspirant Success Stories</h2>
          <p>
            Learn the exact mock test routines, section time allocations, and error analysis habits of aspirants who secured top ranks in government competitive exams.
          </p>
        </div>

        {/* Stories List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#818cf8', fontWeight: 700 }}>
            Loading aspirant journeys...
          </div>
        ) : stories.length === 0 ? (
          <div className="clay-card" style={{ maxWidth: 680, margin: '0 auto', padding: '44px 28px', textAlign: 'center', background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
            <h3 style={{ margin: '0 0 8px', color: 'var(--text-main)' }}>No Success Stories Published Yet</h3>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Verified candidate selection stories and preparation blueprints will appear here once submitted and published.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 28, maxWidth: 940, margin: '0 auto' }}>
            {stories.map((story) => (
              <div key={story.id} className="clay-card" style={{ padding: 32, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                    <div className="story-photo-frame" style={{ padding: 4, borderRadius: 20 }}>
                      {story.photoUrl ? (
                        <img src={story.photoUrl} alt={story.candidateName} className="story-photo-avatar" style={{ width: 64, height: 64, borderRadius: 14, borderWidth: 2, fontSize: '1.2rem' }} />
                      ) : (
                        <div className="story-photo-avatar" style={{ width: 64, height: 64, borderRadius: 14, borderWidth: 2, fontSize: '1.2rem' }}>
                          {story.avatar || 'CD'}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 style={{ margin: '0 0 4px', fontSize: '1.3rem', color: 'var(--text-main)', fontWeight: 800 }}>
                        {story.candidateName}
                      </h3>
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {story.examName} • <span style={{ color: '#0284c7' }}>Batch {story.year}</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <span className="status-pill" style={{ background: 'rgba(5, 150, 105, 0.1)', borderColor: 'rgba(5, 150, 105, 0.3)', color: '#059669', fontWeight: 800, fontSize: '0.84rem' }}>
                      <Award size={14} />
                      {story.rank}
                    </span>
                    <span className="status-pill status-pill-neutral" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                      Score: {story.score}
                    </span>
                  </div>
                </div>

                {/* Strategy narrative */}
                <div style={{ marginBottom: 20 }}>
                  <strong style={{ fontSize: '0.9rem', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <Zap size={14} />
                    Preparation Blueprint & Approach:
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)', lineHeight: 1.65 }}>
                    "{story.strategy}"
                  </p>
                </div>

                {/* Key Actionable Advice */}
                {story.keyAdvice && story.keyAdvice.length > 0 && (
                  <div style={{
                    background: '#f8fafc',
                    padding: 18,
                    borderRadius: 16,
                    border: '1px solid var(--border-subtle)'
                  }}>
                    <strong style={{ fontSize: '0.86rem', color: '#0284c7', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                      <Target size={15} />
                      Actionable Advice for Aspirants:
                    </strong>
                    <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
                      {story.keyAdvice.map((tip, idx) => (
                        <li key={idx} style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Bottom CTA */}
        <div style={{ textAlign: 'center', marginTop: 48 }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
            Ready to craft your own selection story?
          </p>
          <Link href="/" className="btn btn-primary">
            <span>Start Practicing Official Mocks</span>
            <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </div>
  );
}
