'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Star, CheckCircle2, X } from 'lucide-react';
import { fetchApi } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { ALL_EXAM_CATEGORIES } from '../utils/categories';

const REVIEW_HUES = ['clay-white', 'clay-lavender', 'clay-peach', 'clay-cream', 'clay-teal'];

export default React.memo(function TestimonialsSection() {
  const router = useRouter();
  const { user, beginAuthTransition } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [metrics, setMetrics] = useState({
    totalReviews: 0,
    averageRating: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [selectedStar, setSelectedStar] = useState('all');

  const [showModal, setShowModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [name, setName] = useState('');
  const [examCategory, setExamCategory] = useState(ALL_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function loadReviews() {
      setLoading(true);
      try {
        const data = await fetchApi('/reviews');
        if (!active) return;
        if (data && Array.isArray(data.reviews)) {
          setReviews(data.reviews.filter((r) => r.comment && r.comment.trim().length > 0));
        }
        if (data?.metrics) setMetrics(data.metrics);
      } catch (err) {
        console.error('Failed to load reviews:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReviews();
    return () => { active = false; };
  }, []);

  const displayedReviews = useMemo(() => {
    if (selectedStar === 'all') return reviews;
    return reviews.filter((r) => Math.round(r.rating) === Number(selectedStar));
  }, [reviews, selectedStar]);

  const handleOpenModal = () => {
    if (!user) {
      beginAuthTransition({
        mode: 'auth_required',
        targetPath: '/login',
        message: 'Login required',
        subMessage: 'Sign in or register to post a review',
        waitingForReady: false
      });
      router.replace('/login?next=%2F');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    if (user?.name) setName(user.name);
    setShowModal(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setErrorMsg('Please write your review feedback.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const authorName = name.trim() || user?.name || 'Aspirant';
      const role = examCategory ? `${examCategory} Candidate` : 'Competitive Exam Candidate';
      const res = await fetchApi('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          rating: Number(rating),
          comment: comment.trim(),
          userName: authorName,
          userRole: role,
          examCategory
        })
      });
      const created = res.review || {
        id: `rev_${Date.now()}`,
        userName: authorName,
        userRole: role,
        rating: Number(rating),
        comment: comment.trim(),
        dateFormatted: 'Today',
        examCategory
      };
      setReviews((prev) => [created, ...prev]);
      setMetrics((prev) => ({
        ...prev,
        totalReviews: (prev.totalReviews || 0) + 1,
        breakdown: { ...prev.breakdown, [rating]: (prev.breakdown?.[rating] || 0) + 1 }
      }));
      setSuccessMsg('Thank you! Your review is now live.');
      setComment('');
      setTimeout(() => setShowModal(false), 1400);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const marqueeItems = displayedReviews.length >= 2
    ? [...displayedReviews, ...displayedReviews]
    : displayedReviews;

  return (
    <section id="aspirant-reviews" className="band band-cream">
      <div className="container" style={{ display: 'grid', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ display: 'grid', gap: 6 }}>
            <h2 className="section-title">Aspirant Reviews</h2>
            <p className="lead">
              {metrics.averageRating > 0 ? `${metrics.averageRating} ★ average · ` : ''}
              {metrics.totalReviews || reviews.length} genuine candidate reviews — hover any card to pause.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" onClick={handleOpenModal} className="btn btn-ink btn-sm">
              Write a Review
            </button>
            <Link href="/reviews" className="btn btn-outline btn-sm">
              Browse All
            </Link>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSelectedStar('all')}
            className={`btn btn-sm btn-chip${selectedStar === 'all' ? ' is-active' : ''}`}
          >
            All ({metrics.totalReviews || reviews.length})
          </button>
          {[5, 4, 3, 2, 1].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setSelectedStar(star)}
              className={`btn btn-sm btn-chip${selectedStar === star ? ' is-active' : ''}`}
            >
              {star} ★ ({metrics.breakdown?.[star] || 0})
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {loading ? (
          <div className="container" style={{ padding: '24px 0', color: 'var(--ink-meta)' }}>
            Loading aspirant reviews...
          </div>
        ) : displayedReviews.length === 0 ? (
          <div className="container">
            <div className="clay-card" style={{ textAlign: 'center', padding: '32px 20px' }}>
              <p style={{ marginBottom: 12 }}>
                {selectedStar === 'all'
                  ? 'No reviews posted yet. Be the first aspirant to share feedback!'
                  : `No ${selectedStar}-star reviews found.`}
              </p>
              <button type="button" onClick={handleOpenModal} className="btn btn-sky btn-sm">
                Write a Review
              </button>
            </div>
          </div>
        ) : (
          <div className="reviews-marquee">
            <div className={displayedReviews.length >= 2 ? 'reviews-track' : 'container'}>
              {marqueeItems.map((rev, i) => (
                <article
                  key={`${rev.id || i}_${i}`}
                  className={`clay-box review-marquee-card ${REVIEW_HUES[i % REVIEW_HUES.length]}`}
                  style={displayedReviews.length < 2 ? { maxWidth: 420 } : undefined}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="clay-mini-ui">{'★'.repeat(Math.max(1, Math.min(5, Math.round(rev.rating))))}</span>
                    <span className="clay-muted" style={{ fontSize: '0.75rem' }}>{rev.dateFormatted || 'Verified'}</span>
                  </div>
                  <p style={{ fontSize: '0.9rem', lineHeight: 1.5, margin: 0, color: 'inherit' }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{rev.userName}</div>
                      <div className="clay-muted" style={{ fontSize: '0.76rem' }}>{rev.userRole || rev.examCategory || 'Aspirant'}</div>
                    </div>
                    <CheckCircle2 size={14} aria-hidden="true" style={{ opacity: 0.75 }} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div
          className="modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div className="modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: 0, fontSize: '1.3rem' }}>Write a Review</h3>
              <button type="button" className="btn btn-chip btn-sm" onClick={() => setShowModal(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            {errorMsg && (
              <div style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--error-bg)', color: 'var(--error-ink)', fontSize: '0.86rem', marginBottom: 14 }}>
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div style={{ padding: '10px 14px', borderRadius: 12, background: 'var(--success-bg)', color: 'var(--success-ink)', fontSize: '0.86rem', marginBottom: 14 }}>
                {successMsg}
              </div>
            )}

            <form onSubmit={handleSubmitReview} style={{ display: 'grid', gap: 14 }}>
              <div className="form-field">
                <label>Rating</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`btn btn-sm btn-chip${rating === n ? ' is-active' : ''}`}
                    >
                      <Star size={13} fill={rating >= n ? 'currentColor' : 'none'} />
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="homeRevName">Display Name</label>
                <input
                  id="homeRevName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </div>

              <div className="form-field">
                <label htmlFor="homeRevCat">Target Exam</label>
                <select id="homeRevCat" value={examCategory} onChange={(e) => setExamCategory(e.target.value)}>
                  {ALL_EXAM_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="homeRevComment">Your Experience *</label>
                <textarea
                  id="homeRevComment"
                  rows={4}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how Examvory helped your mock practice..."
                />
              </div>

              <button type="submit" disabled={submitting} className="btn btn-ink" style={{ width: '100%' }}>
                {submitting ? 'Submitting...' : 'Post Review →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
});
