'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  PlusCircle,
  Link2,
  FileText,
  Send,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

export default function SubmitMockPage() {
  const { user } = useAuth();
  const [examTitle, setExamTitle] = useState('');
  const [paperUrl, setPaperUrl] = useState('');
  const [category, setCategory] = useState('Assistant Section Officer');
  const [submittedBy, setSubmittedBy] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!examTitle.trim() || !paperUrl.trim()) {
      setError('Please provide the exam paper title and official URL.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      await fetchApi('/submissions', {
        method: 'POST',
        body: JSON.stringify({
          examTitle: examTitle.trim(),
          paperUrl: paperUrl.trim(),
          category,
          submittedBy: user?.name || submittedBy.trim() || 'Aspirant',
          notes: notes.trim()
        })
      });

      setSuccess(true);
      setExamTitle('');
      setPaperUrl('');
      setNotes('');
    } catch (err) {
      setError(err.message || 'Failed to submit mock URL. Please verify connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section">
      <div className="container">
        <div className="section-heading">
          <div className="eyebrow">
            <PlusCircle size={14} color="#818cf8" />
            <span>Crowdsourced Paper Ingestion</span>
          </div>
          <h2>Missing a Mock Paper?</h2>
          <p>
            Have an official question paper or response sheet link from a recent DSSSB, SSC, or Railway exam? Submit it here. Our academic editorial team will verify, digitize, and convert it into a bilingual interactive mock test for the community.
          </p>
        </div>

        <div className="clay-card" style={{ maxWidth: 740, margin: '0 auto', padding: 36 }}>
          {success ? (
            <div style={{ textAlign: 'center', padding: '30px 10px' }}>
              <CheckCircle2 size={56} color="#34d399" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--text-main)', fontWeight: 800 }}>Thank You for Contributing!</h3>
              <p style={{ maxWidth: 480, margin: '12px auto 24px', color: 'var(--text-muted)' }}>
                Your exam paper URL has been logged into our editorial ingestion pipeline. Once verified, it will be added to the official catalog with full bilingual explanations and rank metrics.
              </p>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <button
                  onClick={() => setSuccess(false)}
                  className="btn btn-soft btn-sm"
                >
                  Submit Another Paper
                </button>
                <Link href="/" className="btn btn-primary btn-sm">
                  <span>Browse Current Mocks</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 18 }}>
              <div className="form-field">
                <label>Examination / Post Name</label>
                <input
                  type="text"
                  placeholder="e.g. DSSSB Assistant Section Officer (ASO) 2026 Shift 1"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label>Official Question Paper or Response Sheet Link (URL)</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="url"
                    placeholder="https://dsssb.delhi.gov.in/answerkeys/... or Google Drive / PDF link"
                    value={paperUrl}
                    onChange={(e) => setPaperUrl(e.target.value)}
                    required
                    style={{ paddingLeft: 38 }}
                  />
                  <Link2 size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                <div className="form-field">
                  <label>Post Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option>Assistant Section Officer</option>
                    <option>TGT Teacher</option>
                    <option>PGT Teacher</option>
                    <option>Junior Clerk</option>
                    <option>Multi Tasking Staff (MTS)</option>
                    <option>Patwari</option>
                    <option>Assistant Public Health Inspector</option>
                    <option>Nursing Officer</option>
                    <option>Other Delhi / Central Govt</option>
                  </select>
                </div>

                {!user && (
                  <div className="form-field">
                    <label>Your Name / Email (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Aman or aman@gmail.com"
                      value={submittedBy}
                      onChange={(e) => setSubmittedBy(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="form-field">
                <label>Additional Notes / Exam Date & Shift Info</label>
                <textarea
                  placeholder="Mention exam date, shift timings, or any specific questions that candidates found tricky..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{ minHeight: 90 }}
                />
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
                style={{ width: '100%', marginTop: 8 }}
              >
                <Send size={16} />
                <span>{loading ? 'Submitting...' : 'Submit Exam URL for Review →'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
