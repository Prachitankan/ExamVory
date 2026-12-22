'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Star,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  Filter,
  PenTool,
  Clock,
  User,
  AlertCircle,
  ThumbsUp
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

export default function ReviewsPage() {
  const router = useRouter();
  const { user, beginAuthTransition } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [metrics, setMetrics] = useState({ totalReviews: 0, averageRating: 5.0, breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } });
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);

  // Review submission modal state
  const [showModal, setShowModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [examCategory, setExamCategory] = useState('Assistant Section Officer');
  const [guestName, setGuestName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadReviews();
  }, [sort]);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const data = await fetchApi(`/reviews?sort=${sort}`);
      setReviews(data.reviews || []);
      if (data.metrics) setMetrics(data.metrics);
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenWriteModal = () => {
    if (!user) {
      beginAuthTransition({
        mode: 'auth_required',
        targetPath: '/login',
        message: 'Login required',
        subMessage: 'Sign in or register to post a review',
        waitingForReady: false
      });
      router.replace('/login?next=%2Freviews');
      return;
    }
    setShowModal(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Please write your review feedback.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      await fetchApi('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          rating,
          comment: comment.trim(),
          userName: user?.name || guestName || 'Aspirant',
          userRole: user ? `${user.targetExam || 'Selected Candidate'}` : 'Government Exam Aspirant',
          examCategory
        })
      });

      setShowModal(false);
      setComment('');
      loadReviews();
    } catch (err) {
      setError(err.message || 'Failed to post review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="section">
      <div className="container">
        {/* Section Heading */}
        <div className="section-heading">
          <div className="eyebrow">
            <Star size={14} color="#f59e0b" />
            <span>Community Feedback & Ratings</span>
          </div>
          <h2>Aspirant Experiences & Reviews</h2>
          <p>
            Real feedback from candidates preparing for DSSSB, SSC, and Railway recruitments using our official shift question papers and simulated exam engine.
          </p>
        </div>

        {/* Aggregate Ratings Overview Card */}
        <div className="clay-card" style={{ maxWidth: 880, margin: '0 auto 36px', padding: 32 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center' }}>
            {/* Left Score Block */}
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '3.8rem', fontWeight: 900, fontFamily: 'Outfit', color: '#f59e0b', lineHeight: 1 }}>
                {metrics.averageRating}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, margin: '14px 0 8px' }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={24}
                    fill="#f59e0b"
                    color="#f59e0b"
                  />
                ))}
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Based on <strong style={{ color: 'var(--text-main)' }}>{metrics.totalReviews}</strong> verified candidate reviews
              </div>

              <button
                onClick={handleOpenWriteModal}
                className="btn btn-primary"
                style={{ marginTop: 20 }}
              >
                <PenTool size={16} />
                <span>Write a Review</span>
              </button>
            </div>

            {/* Right Distribution Bars */}
            <div style={{ display: 'grid', gap: 10 }}>
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = metrics.breakdown?.[stars] || 0;
                const percentage = metrics.totalReviews > 0 ? (count / metrics.totalReviews) * 100 : 0;

                return (
                  <div key={stars} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.84rem' }}>
                    <span style={{ width: 32, fontWeight: 700, color: 'var(--text-main)' }}>{stars} ★</span>
                    <div style={{
                      flex: 1,
                      height: 10,
                      borderRadius: 999,
                      background: '#f1f5f9',
                      overflow: 'hidden'
                    }}>
                      <div style={{
                        height: '100%',
                        width: `${percentage}%`,
                        background: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
                        borderRadius: 999,
                        boxShadow: '0 0 10px rgba(245, 158, 11, 0.3)',
                        transition: 'width 0.4s ease'
                      }} />
                    </div>
                    <span style={{ width: 34, textAlign: 'right', color: 'var(--text-muted)' }}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Filter / Sort Bar */}
        <div style={{ maxWidth: 880, margin: '0 auto 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontWeight: 800 }}>All Candidate Reviews ({reviews.length})</h3>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Sort by:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="filter-input"
              style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.84rem', width: 140 }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        {/* Reviews List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#4f46e5', fontWeight: 700 }}>
            Loading candidate reviews...
          </div>
        ) : (
          <div style={{ maxWidth: 880, margin: '0 auto', display: 'grid', gap: 16 }}>
            {reviews.map((rev) => (
              <div key={rev.id} className="clay-card" style={{ padding: 24, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #4f46e5, #0284c7)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                      fontWeight: 900,
                      fontSize: '0.95rem',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.25)'
                    }}>
                      {rev.userName ? rev.userName[0].toUpperCase() : 'A'}
                    </div>

                    <div>
                      <strong style={{ fontSize: '1rem', color: 'var(--text-main)', display: 'block' }}>
                        {rev.userName}
                      </strong>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {rev.userRole || 'Aspirant'} • <span style={{ color: '#0284c7', fontWeight: 600 }}>{rev.examCategory}</span>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={16}
                        fill={s <= rev.rating ? '#d97706' : 'none'}
                        color={s <= rev.rating ? '#d97706' : '#cbd5e1'}
                      />
                    ))}
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text-muted)', lineHeight: 1.65 }}>
                  "{rev.comment}"
                </p>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, fontSize: '0.76rem', color: 'var(--text-dim)' }}>
                  <Clock size={12} style={{ marginRight: 4 }} />
                  <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Write Review Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ background: '#ffffff', border: '1px solid var(--border-medium)', color: 'var(--text-main)' }}>
              <h3 style={{ margin: '0 0 6px', color: 'var(--text-main)', fontWeight: 800 }}>Share Your Preparation Experience</h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 20 }}>
                Help fellow candidates know how Examvory supported your exam revision.
              </p>

              <form onSubmit={handleSubmitReview} style={{ display: 'grid', gap: 16 }}>
                {/* Interactive Star Rating Picker */}
                <div>
                  <label style={{ fontSize: '0.88rem', fontWeight: 700, display: 'block', marginBottom: 8, color: 'var(--text-main)' }}>
                    Overall Rating (1 to 5 Stars):
                  </label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const active = (hoverRating || rating) >= starVal;
                      return (
                        <button
                          key={starVal}
                          type="button"
                          onMouseEnter={() => setHoverRating(starVal)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setRating(starVal)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 4
                          }}
                        >
                          <Star
                            size={30}
                            fill={active ? '#d97706' : 'none'}
                            color={active ? '#d97706' : '#cbd5e1'}
                          />
                        </button>
                      );
                    })}
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#d97706', marginLeft: 8 }}>
                      {rating} of 5 Stars
                    </span>
                  </div>
                </div>

                {!user && (
                  <div className="form-field">
                    <label>Your Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Pooja Sharma, Rohit"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="form-field">
                  <label>Exam Target / Category</label>
                  <select value={examCategory} onChange={(e) => setExamCategory(e.target.value)}>
                    <option value="Assistant Section Officer (ASO)">Assistant Section Officer (ASO)</option>
                    <option value="DASS Grade II / IV (LDC)">DASS Grade II / IV (LDC)</option>
                    <option value="TGT (Trained Graduate Teacher)">TGT (Trained Graduate Teacher)</option>
                    <option value="PGT (Post Graduate Teacher)">PGT (Post Graduate Teacher)</option>
                    <option value="PRT / Nursery Teacher (Primary)">PRT / Nursery Teacher (Primary)</option>
                    <option value="Special Education Teacher">Special Education Teacher</option>
                    <option value="Warder / Matron (Prisons)">Warder / Matron (Prisons)</option>
                    <option value="Statistical Assistant">Statistical Assistant</option>
                    <option value="Welfare Officer / Probation Officer">Welfare Officer / Probation Officer</option>
                    <option value="Patwari / Head Clerk">Patwari / Head Clerk</option>
                    <option value="Nursing Officer / Pharmacist">Nursing Officer / Pharmacist</option>
                    <option value="Multi Tasking Staff (MTS)">Multi Tasking Staff (MTS)</option>
                  </select>
                </div>

                <div className="form-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label>Your Review (Max 600 characters):</label>
                    <span style={{ fontSize: '0.78rem', color: comment.length > 550 ? '#fb7185' : 'var(--text-muted)' }}>
                      {comment.length} / 600
                    </span>
                  </div>
                  <textarea
                    maxLength={600}
                    placeholder="Share how the bilingual questions, timer, or rank calculator helped your exam preparation..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                    style={{ minHeight: 120 }}
                  />
                </div>

                {error && (
                  <div style={{ color: '#fb7185', fontSize: '0.84rem' }}>
                    {error}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="btn btn-soft"
                    style={{ flex: 1 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                  >
                    {submitting ? 'Publishing...' : 'Submit Review'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
