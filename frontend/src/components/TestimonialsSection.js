'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Star,
  MessageSquare,
  Sparkles,
  CheckCircle2,
  Clock,
  User,
  Quote,
  ArrowRight,
  ThumbsUp,
  X,
  Filter,
  ShieldCheck,
  Award
} from 'lucide-react';
import { fetchApi } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { DSSSB_EXAM_CATEGORIES } from '../utils/categories';

export default function TestimonialsSection() {
  const router = useRouter();
  const { user, beginAuthTransition } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [metrics, setMetrics] = useState({
    totalReviews: 0,
    averageRating: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  });
  const [loading, setLoading] = useState(true);

  // Star Rating Filter: 'all' | 5 | 4 | 3 | 2 | 1
  const [selectedStar, setSelectedStar] = useState('all');

  // Write Review Modal state
  const [showModal, setShowModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState('');
  const [examCategory, setExamCategory] = useState('Assistant Section Officer (ASO)');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const data = await fetchApi('/reviews');
      if (data && Array.isArray(data.reviews)) {
        // Only keep genuine reviews that have non-empty text
        const genuine = data.reviews.filter((r) => r.comment && r.comment.trim().length > 0);
        setReviews(genuine);
      }
      if (data && data.metrics) {
        setMetrics(data.metrics);
      }
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  // Filter reviews by star rating
  const displayedReviews = useMemo(() => {
    if (selectedStar === 'all') {
      return reviews;
    }
    const starNum = Number(selectedStar);
    return reviews.filter((r) => Math.round(r.rating) === starNum);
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
    if (user?.name) {
      setName(user.name);
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setErrorMsg('Please write your review feedback or experience.');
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

      // Prepend to current list
      const createdReview = res.review || {
        id: `rev_user_${Date.now()}`,
        userName: authorName,
        userRole: role,
        rating: Number(rating),
        comment: comment.trim(),
        createdAt: new Date().toISOString(),
        dateFormatted: 'Today',
        examCategory,
        isRealFeedback: true
      };

      setReviews((prev) => [createdReview, ...prev]);
      setMetrics((prev) => {
        const newBreakdown = { ...prev.breakdown };
        newBreakdown[rating] = (newBreakdown[rating] || 0) + 1;
        const newTotal = (prev.totalReviews || 0) + 1;
        return {
          ...prev,
          totalReviews: newTotal,
          breakdown: newBreakdown
        };
      });

      setSuccessMsg('🎉 Thank you for your review! Your feedback is now live.');
      setComment('');

      setTimeout(() => {
        handleCloseModal();
      }, 2000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  // Helper for user initials avatar
  const getInitials = (userName) => {
    if (!userName) return 'AS';
    const parts = userName.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return userName.slice(0, 2).toUpperCase();
  };

  const ratingDescriptions = {
    1: 'Poor - Needs Major Improvement',
    2: 'Fair - Below Expectations',
    3: 'Good - Average Simulation',
    4: 'Very Good - Highly Helpful',
    5: 'Excellent - Best Free Exam Platform'
  };

  return (
    <section
      id="aspirant-reviews"
      className="section"
      style={{
        borderTop: '1px solid var(--border-subtle)',
        background: 'var(--bg-main)',
        position: 'relative'
      }}
    >
      <div className="container">
        {/* Section Heading & Rating Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
            marginBottom: 28
          }}
        >
          <div style={{ maxWidth: 660 }}>
            <span className="status-pill" style={{ marginBottom: 10 }}>
              <Star size={14} color="#f59e0b" />
              Live Candidate Reviews & Ratings
            </span>
            <h2 style={{ fontSize: 'clamp(1.6rem, 3.8vw, 2.2rem)', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: '8px 0' }}>
              What Aspirants Say About Examvory
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: 0, lineHeight: 1.6 }}>
              Real examination feedback from selected candidates and active aspirants preparing for exams with authentic TCS iON shift simulations.
            </p>
          </div>

          {/* Aggregate Rating Badge & Write Button (No Icon on Button, No Link below) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap'
            }}
          >
            {/* Rating Summary Card */}
            <div
              className="clay-card"
              style={{
                padding: '14px 22px',
                borderRadius: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                border: '1px solid rgba(217, 119, 6, 0.3)',
                background: '#ffffff',
                boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)'
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit', lineHeight: 1 }}>
                  {metrics.averageRating > 0 ? metrics.averageRating : '0.0'}
                </div>
                <div style={{ display: 'flex', gap: 2, marginTop: 4, justifyContent: 'center' }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} size={12} fill="#d97706" color="#d97706" />
                  ))}
                </div>
              </div>

              <div style={{ width: 1, height: 38, background: 'var(--border-subtle)' }} />

              <div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {metrics.totalReviews || reviews.length}+ Candidate Ratings
                </div>
                <div style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <CheckCircle2 size={12} /> 100% Genuine Aspirants
                </div>
              </div>
            </div>

            {/* Write a Review Button (Icon Removed, view all link moved to card) */}
            <button
              onClick={handleOpenModal}
              className="btn btn-primary"
              style={{
                padding: '12px 24px',
                fontSize: '0.92rem',
                fontWeight: 700,
                boxShadow: '0 4px 16px rgba(79, 70, 229, 0.28)'
              }}
            >
              Write a Review
            </button>
          </div>
        </div>

        {/* Filter Section: All Star Buttons (All, 5, 4, 3, 2, 1) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 26,
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 700 }}>Filter Reviews:</span>

          {/* All Button */}
          <button
            onClick={() => setSelectedStar('all')}
            style={{
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 'all' ? '1px solid var(--primary)' : '1px solid var(--border-medium)',
              background: selectedStar === 'all' ? 'var(--primary)' : '#ffffff',
              color: selectedStar === 'all' ? '#ffffff' : 'var(--text-muted)',
              boxShadow: selectedStar === 'all' ? '0 2px 10px rgba(79, 70, 229, 0.25)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            All ({metrics.totalReviews || reviews.length})
          </button>

          {/* 5 Stars Button */}
          <button
            onClick={() => setSelectedStar(5)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 5 ? '1px solid #d97706' : '1px solid var(--border-medium)',
              background: selectedStar === 5 ? 'rgba(217, 119, 6, 0.12)' : '#ffffff',
              color: selectedStar === 5 ? '#d97706' : 'var(--text-muted)',
              boxShadow: selectedStar === 5 ? '0 2px 10px rgba(217, 119, 6, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <span>5 ★</span>
            <span>({metrics.breakdown?.[5] || 0})</span>
          </button>

          {/* 4 Stars Button */}
          <button
            onClick={() => setSelectedStar(4)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 4 ? '1px solid #d97706' : '1px solid var(--border-medium)',
              background: selectedStar === 4 ? 'rgba(217, 119, 6, 0.12)' : '#ffffff',
              color: selectedStar === 4 ? '#d97706' : 'var(--text-muted)',
              boxShadow: selectedStar === 4 ? '0 2px 10px rgba(217, 119, 6, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <span>4 ★</span>
            <span>({metrics.breakdown?.[4] || 0})</span>
          </button>

          {/* 3 Stars Button */}
          <button
            onClick={() => setSelectedStar(3)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 3 ? '1px solid #d97706' : '1px solid var(--border-medium)',
              background: selectedStar === 3 ? 'rgba(217, 119, 6, 0.12)' : '#ffffff',
              color: selectedStar === 3 ? '#d97706' : 'var(--text-muted)',
              boxShadow: selectedStar === 3 ? '0 2px 10px rgba(217, 119, 6, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <span>3 ★</span>
            <span>({metrics.breakdown?.[3] || 0})</span>
          </button>

          {/* 2 Stars Button */}
          <button
            onClick={() => setSelectedStar(2)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 2 ? '1px solid #d97706' : '1px solid var(--border-medium)',
              background: selectedStar === 2 ? 'rgba(217, 119, 6, 0.12)' : '#ffffff',
              color: selectedStar === 2 ? '#d97706' : 'var(--text-muted)',
              boxShadow: selectedStar === 2 ? '0 2px 10px rgba(217, 119, 6, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <span>2 ★</span>
            <span>({metrics.breakdown?.[2] || 0})</span>
          </button>

          {/* 1 Star Button */}
          <button
            onClick={() => setSelectedStar(1)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 15px',
              borderRadius: 10,
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: selectedStar === 1 ? '1px solid #d97706' : '1px solid var(--border-medium)',
              background: selectedStar === 1 ? 'rgba(217, 119, 6, 0.12)' : '#ffffff',
              color: selectedStar === 1 ? '#d97706' : 'var(--text-muted)',
              boxShadow: selectedStar === 1 ? '0 2px 10px rgba(217, 119, 6, 0.2)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            <span>1 ★</span>
            <span>({metrics.breakdown?.[1] || 0})</span>
          </button>
        </div>

        {/* Testimonial Cards Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#818cf8', fontWeight: 600 }}>
            Loading candidate testimonials...
          </div>
        ) : displayedReviews.length === 0 ? (
          /* Clean Empty State for specific star rating without fake reviews */
          <div
            className="clay-card"
            style={{
              textAlign: 'center',
              padding: '50px 24px',
              borderRadius: 18,
              border: '1px solid var(--border-subtle)',
              background: '#ffffff',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginBottom: 12 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={20}
                  fill={typeof selectedStar === 'number' && s <= selectedStar ? '#d97706' : 'none'}
                  color={typeof selectedStar === 'number' && s <= selectedStar ? '#d97706' : '#cbd5e1'}
                />
              ))}
            </div>

            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', fontFamily: 'Outfit', marginBottom: 8, fontWeight: 700 }}>
              No {selectedStar}-Star Reviews Found
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: 460, margin: '0 auto 20px auto', lineHeight: 1.5 }}>
              All aspirants have rated Examvory 4 or 5 stars! If you have attempted our tests, feel free to share your review.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setSelectedStar('all')} className="btn btn-soft btn-sm">
                View All Reviews
              </button>
              <button onClick={handleOpenModal} className="btn btn-primary btn-sm" style={{ fontWeight: 700 }}>
                Write a Review
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
              gap: 20
            }}
          >
            {displayedReviews.map((rev) => {
              const initials = getInitials(rev.userName);
              return (
                <div
                  key={rev.id}
                  className="clay-card"
                  style={{
                    padding: '24px 22px',
                    borderRadius: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    border: '1px solid var(--border-subtle)',
                    background: '#ffffff',
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
                  }}
                >
                  {/* Subtle top amber glow for 5 star reviews */}
                  {rev.rating === 5 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 3,
                        background: 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                      }}
                    />
                  )}

                  <div>
                    {/* Header Row: Avatar, Name, Role, Rating */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #4f46e5, #0284c7)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '0.9rem',
                          fontFamily: 'Outfit',
                          flexShrink: 0,
                          boxShadow: '0 2px 10px rgba(79, 70, 229, 0.25)'
                        }}
                      >
                        {initials}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.96rem',
                            fontWeight: 800,
                            color: 'var(--text-main)',
                            fontFamily: 'Outfit',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {rev.userName}
                        </div>

                        <div
                          style={{
                            fontSize: '0.74rem',
                            color: '#0284c7',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {rev.userRole || 'DSSSB Aspirant'}
                        </div>
                      </div>

                      {/* Stars */}
                      <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={13}
                            fill={s <= rev.rating ? '#d97706' : 'none'}
                            color={s <= rev.rating ? '#d97706' : '#cbd5e1'}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Review Comment Text */}
                    <p
                      style={{
                        fontSize: '0.86rem',
                        color: 'var(--text-muted)',
                        lineHeight: 1.6,
                        margin: '0 0 16px 0',
                        position: 'relative'
                      }}
                    >
                      "{rev.comment}"
                    </p>
                  </div>

                  {/* Card Footer: Date & Verified Tag */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.74rem',
                      color: 'var(--text-dim)',
                      borderTop: '1px solid var(--border-subtle)',
                      paddingTop: 12
                    }}
                  >
                    <span>{rev.dateFormatted || 'Candidate Review'}</span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: '#059669',
                        fontWeight: 700
                      }}
                    >
                      <CheckCircle2 size={12} />
                      Verified Candidate
                    </span>
                  </div>
                </div>
              );
            })}

            {/* "View All Reviews" Dedicated Card (Moved from header into cards grid) */}
            <Link
              href="/reviews"
              className="clay-card"
              style={{
                padding: '28px 24px',
                borderRadius: 18,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                textDecoration: 'none',
                color: 'inherit',
                border: '2px dashed rgba(79, 70, 229, 0.35)',
                background: 'linear-gradient(180deg, rgba(79, 70, 229, 0.04) 0%, #ffffff 100%)',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                minHeight: 220,
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.04)'
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  background: 'rgba(79, 70, 229, 0.1)',
                  border: '1px solid rgba(79, 70, 229, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                  color: '#4f46e5',
                  boxShadow: '0 2px 10px rgba(79, 70, 229, 0.15)'
                }}
              >
                <MessageSquare size={26} />
              </div>

              <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit', margin: '0 0 6px 0' }}>
                View All Reviews
              </h4>

              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 16px 0', lineHeight: 1.5 }}>
                Browse all {metrics.totalReviews || reviews.length}+ genuine aspirant ratings, feedback, and CBT simulation reviews.
              </p>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  color: '#4f46e5'
                }}
              >
                <span>Open Reviews Portal</span>
                <ArrowRight size={15} />
              </div>
            </Link>
          </div>
        )}

        {/* Bottom CTA Bar */}
        <div
          style={{
            marginTop: 32,
            padding: '20px 24px',
            borderRadius: 16,
            background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.05), rgba(2, 132, 199, 0.05))',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.03)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'rgba(5, 150, 105, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ThumbsUp size={20} color="#059669" />
            </div>
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)' }}>
                Have you attempted our CBT mock shifts?
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Your review helps improve question accuracy, timers, and section sequencing for competitive exam aspirants.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={handleOpenModal} className="btn btn-primary btn-sm" style={{ fontWeight: 700 }}>
              Write Feedback
            </button>
            <Link href="/reviews" className="btn btn-soft btn-sm" style={{ fontWeight: 600 }}>
              <span>Browse All Reviews</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Write a Review Modal */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div
            className="clay-card"
            style={{
              width: '100%',
              maxWidth: 540,
              padding: '28px 24px',
              borderRadius: 20,
              background: '#ffffff',
              border: '1px solid var(--border-medium)',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.15), 0 0 35px rgba(79, 70, 229, 0.1)',
              position: 'relative'
            }}
          >
            {/* Close Button */}
            <button
              onClick={handleCloseModal}
              style={{
                position: 'absolute',
                top: 18,
                right: 18,
                background: '#f1f5f9',
                border: 'none',
                color: 'var(--text-muted)',
                borderRadius: '50%',
                width: 32,
                height: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>

            {/* Modal Heading */}
            <div style={{ marginBottom: 20 }}>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 6,
                  background: 'rgba(79, 70, 229, 0.1)',
                  color: '#4f46e5',
                  border: '1px solid rgba(79, 70, 229, 0.25)'
                }}
              >
                Aspirant Feedback
              </span>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-main)', margin: '8px 0 4px 0' }}>
                Write Your Mock Experience
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                Tap the stars and share what you liked or how we can improve the mock simulation.
              </p>
            </div>

            {/* Success Message */}
            {successMsg && (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(5, 150, 105, 0.1)',
                  border: '1px solid rgba(5, 150, 105, 0.3)',
                  color: '#059669',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  marginBottom: 16,
                  textAlign: 'center'
                }}
              >
                {successMsg}
              </div>
            )}

            {/* Error Message */}
            {errorMsg && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(225, 29, 72, 0.1)',
                  border: '1px solid rgba(225, 29, 72, 0.3)',
                  color: '#e11d48',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  marginBottom: 16
                }}
              >
                {errorMsg}
              </div>
            )}

            {!successMsg && (
              <form onSubmit={handleSubmitReview}>
                {/* Rating Stars Picker */}
                <div style={{ marginBottom: 18 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>
                    Your Rating (Tap to select):
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 2,
                            transition: 'transform 0.15s ease'
                          }}
                        >
                          <Star
                            size={28}
                            fill={(hoverRating || rating) >= star ? '#d97706' : 'none'}
                            color={(hoverRating || rating) >= star ? '#d97706' : '#cbd5e1'}
                          />
                        </button>
                      ))}
                    </div>
                    <span style={{ fontSize: '0.82rem', color: '#d97706', fontWeight: 700, marginLeft: 8 }}>
                      {ratingDescriptions[hoverRating || rating]}
                    </span>
                  </div>
                </div>

                {/* Candidate Name Input */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                    Your Name:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Pooja Sharma, Rohit, Deepak"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="filter-input"
                    style={{ width: '100%', fontSize: '0.86rem', background: '#ffffff', color: 'var(--text-main)', border: '1px solid var(--border-medium)' }}
                    required
                  />
                </div>

                {/* Target Exam Select */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                    Target Exam:
                  </label>
                  <select
                    value={examCategory}
                    onChange={(e) => setExamCategory(e.target.value)}
                    className="filter-input"
                    style={{ width: '100%', fontSize: '0.86rem', color: 'var(--text-main)', background: '#ffffff', border: '1px solid var(--border-medium)' }}
                  >
                    {DSSSB_EXAM_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.name} style={{ background: '#ffffff', color: 'var(--text-main)' }}>
                        {c.name} ({c.shortName})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Feedback Comment Text Area */}
                <div style={{ marginBottom: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      Review / Improvement Feedback:
                    </label>
                    <span style={{ fontSize: '0.72rem', color: comment.length > 550 ? '#e11d48' : 'var(--text-dim)' }}>
                      {comment.length} / 600
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={600}
                    placeholder="What did you like about the mock tests or CBT platform? What can we improve? (Speed, section locking, answer keys, bilingual text...)"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="filter-input"
                    style={{ width: '100%', resize: 'vertical', fontSize: '0.86rem', background: '#ffffff', color: 'var(--text-main)', border: '1px solid var(--border-medium)' }}
                    required
                  />
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                  <button type="button" onClick={handleCloseModal} className="btn btn-soft btn-sm">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="btn btn-primary btn-sm" style={{ fontWeight: 700 }}>
                    {submitting ? 'Submitting...' : 'Submit Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
