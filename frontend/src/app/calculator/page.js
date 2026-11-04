'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Calculator,
  Link2,
  FileSpreadsheet,
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  TrendingUp,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { fetchApi } from '../../utils/api';

export default function RankCalculatorPage() {
  const [url, setUrl] = useState('');
  const [examType, setExamType] = useState('DSSSB');
  const [category, setCategory] = useState('UR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = async (e) => {
    if (e) e.preventDefault();
    if (!url.trim()) {
      setError('Please enter your response sheet URL or choose a preset below.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const data = await fetchApi('/calculator/rank', {
        method: 'POST',
        body: JSON.stringify({
          url: url.trim(),
          examType,
          category
        })
      });

      if (data.success) {
        setResult(data.data);
      } else {
        setError(data.error || 'Failed to parse response sheet.');
      }
    } catch (err) {
      setError(err.message || 'Error processing response sheet URL.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadPreset = async (presetKey) => {
    setError('');
    setLoading(true);
    let sampleUrl = '';
    if (presetKey === 'aso') {
      sampleUrl = 'https://dsssb.digialm.com//per/g01/pub/1258/touchstone/AssessmentQPHTMLMode1//1258O2420/1258O2420S1D4912/17078912389100.html';
      setUrl(sampleUrl);
    } else if (presetKey === 'tgt_cs') {
      sampleUrl = 'https://dsssb.digialm.com//per/g01/pub/1258/touchstone/AssessmentQPHTMLMode1//1258O2415/1258O2415S2D8110/17004819201990.html';
      setUrl(sampleUrl);
    } else if (presetKey === 'mts') {
      sampleUrl = 'https://dsssb.digialm.com//per/g01/pub/1258/touchstone/AssessmentQPHTMLMode1//1258O2430/1258O2430S1D1092/17059102481090.html';
      setUrl(sampleUrl);
    }

    try {
      const data = await fetchApi('/calculator/rank', {
        method: 'POST',
        body: JSON.stringify({
          samplePreset: presetKey,
          category
        })
      });
      if (data.success) {
        setResult(data.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to load sample response.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section">
      <div className="container">
        {/* Header */}
        <div className="section-heading">
          <div className="eyebrow">
            <Calculator size={14} color="#818cf8" />
            <span>Official Scoring Engine</span>
          </div>
          <h2>Rank & Marks Calculator</h2>
          <p>
            Paste your official TCS iON / Digialm candidate response sheet link to generate normalized scores, sectional breakdowns, and all-India category rank estimates.
          </p>
        </div>

        {/* Input Form Card */}
        <div className="clay-card" style={{ maxWidth: 780, margin: '0 auto 36px', padding: 32 }}>
          <form onSubmit={handleCalculate} style={{ display: 'grid', gap: 18 }}>
            <div className="form-field">
              <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Exam Response Sheet URL:</span>
                <span style={{ fontSize: '0.78rem', color: '#38bdf8' }}>
                  Digialm / TCS iON HTML Link
                </span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="url"
                  placeholder="https://dsssb.digialm.com//per/g01/pub/1258/touchstone/AssessmentQPHTMLMode1/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  style={{ paddingLeft: 38 }}
                />
                <Link2 size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              <div className="form-field">
                <label>Conducting Body</label>
                <select value={examType} onChange={(e) => setExamType(e.target.value)}>
                  <option value="DSSSB">DSSSB (0.25 Negative Marking)</option>
                  <option value="SSC">SSC CGL / CHSL (0.50 Negative)</option>
                  <option value="RRB">Railway RRB (0.33 Negative)</option>
                </select>
              </div>

              <div className="form-field">
                <label>Reservation Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="UR">UR (Unreserved / General)</option>
                  <option value="OBC">OBC (Delhi / Central)</option>
                  <option value="SC">SC (Scheduled Caste)</option>
                  <option value="ST">ST (Scheduled Tribe)</option>
                  <option value="EWS">EWS (Economically Weaker Section)</option>
                </select>
              </div>
            </div>

            {error && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
                fontSize: '0.86rem'
              }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 6 }}
            >
              <Calculator size={18} />
              <span>{loading ? 'Parsing Exam Response Sheet...' : 'Calculate My Marks & Rank →'}</span>
            </button>
          </form>

          {/* Preset Buttons for instant demo */}
          <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: 10, textAlign: 'center' }}>
              ⚡ Don't have a URL right now? Load a 1-click official sample response:
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => handleLoadPreset('aso')}
                className="btn btn-soft btn-sm"
              >
                DSSSB ASO 2026 Sample
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('tgt_cs')}
                className="btn btn-soft btn-sm"
              >
                DSSSB TGT CS 2025 Sample
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('mts')}
                className="btn btn-soft btn-sm"
              >
                DSSSB MTS 2026 Sample
              </button>
            </div>
          </div>
        </div>

        {/* Results Presentation */}
        {result && (
          <div style={{ maxWidth: 880, margin: '0 auto' }}>
            {/* Candidate Summary Card */}
            <div className="clay-card" style={{ marginBottom: 24, padding: 28, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
                <div>
                  <span className="status-pill status-pill-neutral" style={{ marginBottom: 6 }}>
                    {result.category} Category
                  </span>
                  <h3 style={{ margin: '4px 0', fontSize: '1.35rem', color: 'var(--text-main)', fontWeight: 800 }}>{result.candidateName}</h3>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Roll No: <strong style={{ color: 'var(--text-main)' }}>{result.rollNumber}</strong> • {result.examName}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span className="status-pill" style={{ background: 'rgba(5, 150, 105, 0.12)', borderColor: 'rgba(5, 150, 105, 0.3)', color: '#059669', fontWeight: 800 }}>
                    <ShieldCheck size={14} />
                    {result.status}
                  </span>
                  <div style={{ fontSize: '0.8rem', color: '#0284c7', marginTop: 4, fontWeight: 600 }}>
                    {result.verdict}
                  </div>
                </div>
              </div>

              {/* Big Metrics Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, textAlign: 'center', marginBottom: 24 }}>
                <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                  <span className="metric-label">Raw Score</span>
                  <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                    {result.rawScore}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    +{result.positiveMarks} | -{result.negativeMarks}
                  </span>
                </div>

                <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                  <span className="metric-label">Normalized Score</span>
                  <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#0284c7', fontFamily: 'Outfit' }}>
                    {result.normalizedScore}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 700 }}>
                    Shift Calibrated
                  </span>
                </div>

                <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                  <span className="metric-label">All-India Rank</span>
                  <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#059669', fontFamily: 'Outfit' }}>
                    #{result.estimatedRankOverall}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    of {result.totalCandidatesInPool?.toLocaleString()}
                  </span>
                </div>

                <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                  <span className="metric-label">Category Rank ({result.category})</span>
                  <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#7c3aed', fontFamily: 'Outfit' }}>
                    #{result.estimatedRankCategory}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Cutoff ~{result.expectedCutoff}
                  </span>
                </div>
              </div>

              {/* Counts Bar */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-around',
                flexWrap: 'wrap',
                gap: 12,
                padding: '12px 18px',
                borderRadius: 14,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.86rem',
                color: 'var(--text-main)'
              }}>
                <span>Total: <strong>{result.totalQuestions}</strong></span>
                <span style={{ color: '#059669' }}>Correct: <strong>{result.correct}</strong></span>
                <span style={{ color: '#e11d48' }}>Wrong: <strong>{result.incorrect}</strong></span>
                <span style={{ color: 'var(--text-dim)' }}>Blank: <strong>{result.unattempted}</strong></span>
                <span style={{ color: '#0284c7' }}>Accuracy: <strong>{result.accuracy}%</strong></span>
              </div>
            </div>

            {/* Sectional Breakdown Table */}
            {result.sectionalBreakdown && (
              <div className="clay-card" style={{ padding: 24, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                <h4 style={{ fontSize: '1.15rem', marginBottom: 14, color: 'var(--text-main)', fontWeight: 800 }}>Sectional Score & Accuracy Breakdown</h4>
                <div style={{ display: 'grid', gap: 10 }}>
                  {result.sectionalBreakdown.map((sec, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 18px',
                        borderRadius: 12,
                        background: '#f8fafc',
                        border: '1px solid var(--border-subtle)',
                        flexWrap: 'wrap',
                        gap: 10
                      }}
                    >
                      <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>{sec.section}</strong>
                      <div style={{ display: 'flex', gap: 16, fontSize: '0.86rem' }}>
                        <span>Attempted: {sec.attempted}/{sec.total}</span>
                        <span style={{ color: '#059669' }}>✔ {sec.correct}</span>
                        <span style={{ color: '#e11d48' }}>✖ {sec.incorrect}</span>
                        <strong style={{ color: '#0284c7' }}>Score: {sec.score.toFixed(2)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
