'use client';

import React, { useState } from 'react';
import {
  Calculator,
  Link2,
  AlertCircle,
  ShieldCheck,
  Info,
  Target
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import RequireAuth from '../../components/RequireAuth';

export default function RankCalculatorPage() {
  const [url, setUrl] = useState('');
  const [examName, setExamName] = useState('');
  const [marksPerQuestion, setMarksPerQuestion] = useState('2');
  const [negativeMarking, setNegativeMarking] = useState('0.5');
  const [category, setCategory] = useState('UR');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = async (e) => {
    if (e) e.preventDefault();
    const cleanUrl = url.trim();
    const cleanExamName = examName.trim();

    if (!cleanUrl) {
      setError('Please enter your official answer key / response sheet URL.');
      return;
    }
    if (/\bdsssb\b/i.test(cleanExamName) || /\bdsssb\b/i.test(cleanUrl)) {
      setError('DSSSB exams are not supported because DSSSB answer keys do not show candidate selected responses.');
      return;
    }
    if (cleanExamName.length < 2) {
      setError('Please enter the exam name (e.g., SSC CGL Tier-1, RRB NTPC).');
      return;
    }

    const pos = Number(marksPerQuestion);
    const neg = Number(negativeMarking);
    if (!Number.isFinite(pos) || pos <= 0 || pos > 20) {
      setError('Marks per question must be greater than 0 and at most 20.');
      return;
    }
    if (!Number.isFinite(neg) || neg < 0 || neg > 10) {
      setError('Negative marking must be between 0 and 10.');
      return;
    }

    setError('');
    setResult(null);
    setLoading(true);

    try {
      const data = await fetchApi('/calculator/rank', {
        method: 'POST',
        body: JSON.stringify({
          url: cleanUrl,
          examName: cleanExamName,
          marksPerQuestion: pos,
          negativeMarking: neg,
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

  const progressPct = result && result.totalMarks > 0
    ? Math.max(0, Math.min(100, (result.finalMarks / result.totalMarks) * 100))
    : 0;

  return (
    <RequireAuth
      message="Login required"
      subMessage="Sign in or register to use the Rank & Marks Calculator"
    >
      <div className="section calc-glass-band">
        <div className="container">
          {/* Header */}
          <div className="section-heading">
            <div className="eyebrow">
              <Calculator size={14} color="#818cf8" />
              <span>Official Scoring Engine</span>
            </div>
            <h2>Rank &amp; Marks Calculator</h2>
            <p>
              Paste your official TCS iON / Digialm candidate response sheet link and enter your exam marking scheme to calculate exact marks and category safe score.
            </p>
          </div>

          {/* Input Form Card */}
          <div className="clay-card" style={{ maxWidth: 780, margin: '0 auto 36px', padding: 32 }}>
            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              marginBottom: 20,
              borderRadius: 12,
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              color: '#92400e',
              fontSize: '0.84rem',
              lineHeight: 1.45
            }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>DSSSB is not supported:</strong> DSSSB answer keys do not display the candidate&apos;s selected response, so marks cannot be calculated from a DSSSB link. Use this calculator for other exams (SSC, RRB, etc.) whose response sheets show chosen options.
              </span>
            </div>

            <form onSubmit={handleCalculate} style={{ display: 'grid', gap: 18 }}>
              <div className="form-field">
                <label style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span>Exam Response Sheet URL *</span>
                  <span style={{ fontSize: '0.78rem', color: '#0284c7' }}>
                    Digialm / TCS iON HTML Link
                  </span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="url"
                    required
                    placeholder="https://cdn.digialm.com/per/g01/pub/.../AssessmentQPHTMLMode1/..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    style={{ paddingLeft: 38 }}
                  />
                  <Link2 size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="calcExamName">Exam Name *</label>
                <input
                  id="calcExamName"
                  type="text"
                  required
                  maxLength={120}
                  placeholder="e.g. SSC CGL Tier-1, RRB NTPC CBT-1"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
                <div className="form-field">
                  <label htmlFor="calcMarksPerQ">Marks per Question *</label>
                  <input
                    id="calcMarksPerQ"
                    type="number"
                    required
                    min="0.25"
                    max="20"
                    step="0.25"
                    value={marksPerQuestion}
                    onChange={(e) => setMarksPerQuestion(e.target.value)}
                    placeholder="e.g. 1 or 2"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="calcNegMark">Negative Marking *</label>
                  <input
                    id="calcNegMark"
                    type="number"
                    required
                    min="0"
                    max="10"
                    step="0.01"
                    value={negativeMarking}
                    onChange={(e) => setNegativeMarking(e.target.value)}
                    placeholder="e.g. 0.25, 0.33, 0.50"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="calcCategory">Reservation Category *</label>
                  <select id="calcCategory" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="UR">UR / General</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="EWS">EWS</option>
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
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#b91c1c',
                  fontSize: '0.86rem'
                }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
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
                <span>{loading ? 'Parsing Exam Response Sheet...' : 'Calculate My Marks & Safe Score →'}</span>
              </button>
            </form>
          </div>

          {/* Results Presentation */}
          {result && (
            <div style={{ maxWidth: 880, margin: '0 auto' }}>
              {/* Summary Card */}
              <div className="clay-card" style={{ marginBottom: 24, padding: 28, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
                  <div>
                    <span className="status-pill status-pill-neutral" style={{ marginBottom: 6 }}>
                      {result.category} Category
                    </span>
                    <h3 style={{ margin: '4px 0', fontSize: '1.35rem', color: 'var(--text-main)', fontWeight: 800 }}>
                      {result.examName}
                    </h3>
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                      Marking: <strong style={{ color: 'var(--text-main)' }}>+{result.marksPerQuestion} / -{result.negativeMarking}</strong>
                      {result.examDate ? ` • ${result.examDate}` : ''}
                      {result.shift ? ` • ${result.shift}` : ''}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span
                      className="status-pill"
                      style={{
                        background: result.isSafeScore === false ? 'rgba(239, 68, 68, 0.12)' : 'rgba(5, 150, 105, 0.12)',
                        borderColor: result.isSafeScore === false ? 'rgba(239, 68, 68, 0.35)' : 'rgba(5, 150, 105, 0.3)',
                        color: result.isSafeScore === false ? '#dc2626' : '#059669',
                        fontWeight: 800
                      }}
                    >
                      {result.isSafeScore === false ? <Target size={14} /> : <ShieldCheck size={14} />}
                      {result.status}
                    </span>
                    <div style={{ fontSize: '0.8rem', color: '#0284c7', marginTop: 6, fontWeight: 600 }}>
                      {result.verdict}
                    </div>
                  </div>
                </div>

                {/* Big Metrics Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, textAlign: 'center', marginBottom: 20 }}>
                  <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                    <span className="metric-label">Final Marks</span>
                    <div style={{ fontSize: '2.1rem', fontWeight: 900, color: 'var(--text-main)', fontFamily: 'Outfit' }}>
                      {result.finalMarks}
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      out of {result.totalMarks} (+{result.positiveMarks} | -{result.negativeMarks})
                    </span>
                  </div>

                  <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                    <span className="metric-label">Score Percentage</span>
                    <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#0284c7', fontFamily: 'Outfit' }}>
                      {result.scorePercentage}%
                    </div>
                    <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 700 }}>
                      Accuracy: {result.accuracy}%
                    </span>
                  </div>

                  <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                    <span className="metric-label">Safe Score ({result.category})</span>
                    <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#7c3aed', fontFamily: 'Outfit' }}>
                      {result.safeScore !== null ? result.safeScore : 'N/A'}
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {result.safeScorePercent !== null
                        ? `${result.safeScorePercent}% of ${result.totalMarks} marks`
                        : 'UR reference: 80%'}
                    </span>
                  </div>

                  <div style={{ background: '#f8fafc', padding: 18, borderRadius: 16, border: '1px solid var(--border-subtle)' }}>
                    <span className="metric-label">vs Safe Score</span>
                    <div style={{
                      fontSize: '2.1rem',
                      fontWeight: 900,
                      color: result.isSafeScore === false ? '#dc2626' : '#059669',
                      fontFamily: 'Outfit'
                    }}>
                      {result.marksGap !== null
                        ? `${result.marksGap >= 0 ? '+' : ''}${result.marksGap}`
                        : '—'}
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {result.marksGap === null
                        ? 'No EWS threshold set'
                        : result.isSafeScore
                          ? 'Above target'
                          : 'Marks needed'}
                    </span>
                  </div>
                </div>

                {/* Safe Score Progress Bar */}
                {result.safeScorePercent !== null && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 600, marginBottom: 6, color: 'var(--text-muted)' }}>
                      <span>Your Score: {result.scorePercentage}% ({result.finalMarks}/{result.totalMarks})</span>
                      <span>Safe Target ({result.category}): {result.safeScorePercent}% ({result.safeScore})</span>
                    </div>
                    <div style={{ position: 'relative', height: 12, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                      <div style={{
                        height: '100%',
                        width: `${progressPct}%`,
                        borderRadius: 999,
                        background: result.isSafeScore ? '#10b981' : '#f59e0b',
                        transition: 'width 0.4s ease'
                      }} />
                      <div
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: `${result.safeScorePercent}%`,
                          width: 3,
                          background: '#0f172a'
                        }}
                      />
                    </div>
                  </div>
                )}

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
                  <span>Attempted: <strong>{result.totalAttempted}</strong></span>
                  <span style={{ color: '#059669' }}>Correct: <strong>{result.correct}</strong></span>
                  <span style={{ color: '#e11d48' }}>Wrong: <strong>{result.incorrect}</strong></span>
                  <span style={{ color: 'var(--text-dim)' }}>Blank: <strong>{result.unattempted}</strong></span>
                  {result.unverified > 0 && (
                    <span style={{ color: '#b45309' }}>Unverified Key: <strong>{result.unverified}</strong></span>
                  )}
                </div>
              </div>

              {/* Sectional Breakdown Table */}
              {result.sectionalBreakdown && (
                <div className="clay-card" style={{ padding: 24, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                  <h4 style={{ fontSize: '1.15rem', marginBottom: 14, color: 'var(--text-main)', fontWeight: 800 }}>Sectional Score &amp; Accuracy Breakdown</h4>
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
                        <div style={{ display: 'flex', gap: 16, fontSize: '0.86rem', flexWrap: 'wrap' }}>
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
    </RequireAuth>
  );
}
