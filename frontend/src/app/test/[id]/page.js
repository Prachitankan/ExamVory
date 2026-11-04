'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Clock,
  Globe2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Send,
  RotateCcw,
  BookOpen,
  Award,
  BarChart3,
  ArrowLeft,
  Bookmark,
  Zap,
  TrendingUp,
  ShieldCheck,
  Lock,
  Timer,
  AlertCircle
} from 'lucide-react';
import { fetchApi } from '../../../utils/api';
import { useAuth } from '../../../context/AuthContext';

export default function TestSimulationPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const mockId = params.id;

  const [mock, setMock] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Section Sequencing & Lock State (No Swapping Allowed)
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);
  const [submittedSections, setSubmittedSections] = useState({});
  const [sectionLockNotice, setSectionLockNotice] = useState('');

  // Exam Engine State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [qId]: optionIndex }
  const [markedForReview, setMarkedForReview] = useState({}); // { [qId]: boolean }
  const [visited, setVisited] = useState({}); // { [qId]: boolean }
  const [language, setLanguage] = useState('en'); // 'en' or 'hi'

  // Timer State
  const [timeLeft, setTimeLeft] = useState(7200); // default 2 hours (7200s)
  const [isTimerRunning, setIsTimerRunning] = useState(true);

  // Modals & Evaluation
  const [showSectionSubmitModal, setShowSectionSubmitModal] = useState(false);
  const [showFinalSubmitModal, setShowFinalSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null); // When submitted, holds full evaluation
  const [reviewMode, setReviewMode] = useState(false); // To inspect question solutions

  // Load mock and questions
  useEffect(() => {
    async function loadTest() {
      try {
        setLoading(true);
        const data = await fetchApi(`/mocks/${mockId}`);
        setMock(data.mock);
        setQuestions(data.questions || []);

        if (data.mock) {
          // Timer Rule:
          // Full-Length: 120 minutes (2 Hours = 7200s)
          // Sectional: 24 minutes (1440s)
          const isSectional = data.mock.mockType === 'SECTIONAL' || (data.mock.durationMinutes && data.mock.durationMinutes <= 30);
          const totalMinutes = isSectional ? 24 : (data.mock.durationMinutes || 120);
          setTimeLeft(totalMinutes * 60);
          setActiveSectionIndex(0);
        }
      } catch (err) {
        console.error('Failed to load test:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTest();
  }, [mockId]);

  // Active section name
  const activeSectionName = useMemo(() => {
    if (!mock || !mock.sections || mock.sections.length === 0) return 'General';
    return mock.sections[activeSectionIndex] || mock.sections[0];
  }, [mock, activeSectionIndex]);

  // Questions belonging to the active section
  const currentSectionQuestions = useMemo(() => {
    if (result && reviewMode) return questions; // In review mode, show all questions
    return questions.filter((q) => q.section === activeSectionName);
  }, [questions, activeSectionName, result, reviewMode]);

  // Synchronize currentIndex to first question of new section if out of bounds
  useEffect(() => {
    if (!result && currentSectionQuestions.length > 0) {
      const activeQ = questions[currentIndex];
      if (!activeQ || activeQ.section !== activeSectionName) {
        const firstIdx = questions.findIndex((q) => q.section === activeSectionName);
        if (firstIdx !== -1) {
          setCurrentIndex(firstIdx);
        }
      }
    }
  }, [activeSectionName, currentSectionQuestions, currentIndex, questions, result]);

  // Mark current question as visited
  useEffect(() => {
    if (questions.length > 0 && questions[currentIndex]) {
      const qId = questions[currentIndex].id;
      setVisited((prev) => ({ ...prev, [qId]: true }));
    }
  }, [currentIndex, questions]);

  // Timer countdown
  useEffect(() => {
    if (!isTimerRunning || result) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitTest(); // Auto-submit on time expiry
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerRunning, result]);

  // Format HH:MM:SS or MM:SS
  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const currentQ = questions[currentIndex] || questions[0];

  const handleSelectOption = (optIndex) => {
    if (!currentQ || result) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQ.id]: optIndex
    }));
  };

  const handleClearResponse = () => {
    if (!currentQ || result) return;
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[currentQ.id];
      return copy;
    });
  };

  const handleToggleReview = () => {
    if (!currentQ || result) return;
    setMarkedForReview((prev) => ({
      ...prev,
      [currentQ.id]: !prev[currentQ.id]
    }));
    handleNext();
  };

  // Move within the current active section
  const handleNext = () => {
    if (!currentSectionQuestions.length) return;
    const currentPosInSection = currentSectionQuestions.findIndex((q) => q.id === currentQ?.id);
    if (currentPosInSection < currentSectionQuestions.length - 1) {
      const nextQ = currentSectionQuestions[currentPosInSection + 1];
      const nextGlobalIdx = questions.findIndex((q) => q.id === nextQ.id);
      if (nextGlobalIdx !== -1) setCurrentIndex(nextGlobalIdx);
    }
  };

  const handlePrevious = () => {
    if (!currentSectionQuestions.length) return;
    const currentPosInSection = currentSectionQuestions.findIndex((q) => q.id === currentQ?.id);
    if (currentPosInSection > 0) {
      const prevQ = currentSectionQuestions[currentPosInSection - 1];
      const prevGlobalIdx = questions.findIndex((q) => q.id === prevQ.id);
      if (prevGlobalIdx !== -1) setCurrentIndex(prevGlobalIdx);
    }
  };

  // Palette jump: only within current section
  const handleJumpToQuestion = (qObj) => {
    if (result && reviewMode) {
      // In review mode, free navigation is allowed
      const idx = questions.findIndex((q) => q.id === qObj.id);
      if (idx !== -1) setCurrentIndex(idx);
      return;
    }

    if (qObj.section !== activeSectionName) {
      triggerLockNotice(
        `Section swapping is disabled. You cannot access '${qObj.section}' until '${activeSectionName}' is submitted.`
      );
      return;
    }

    const idx = questions.findIndex((q) => q.id === qObj.id);
    if (idx !== -1) {
      setCurrentIndex(idx);
    }
  };

  // Section Tab Click: strict check
  const handleSectionTabClick = (secIdx, secName) => {
    if (result && reviewMode) {
      // Allow free browsing in solution review mode
      setActiveSectionIndex(secIdx);
      const firstIdx = questions.findIndex((q) => q.section === secName);
      if (firstIdx !== -1) setCurrentIndex(firstIdx);
      return;
    }

    if (secIdx === activeSectionIndex) return;

    if (secIdx < activeSectionIndex) {
      triggerLockNotice(
        `Section '${secName}' was already submitted and is now permanently locked.`
      );
    } else {
      triggerLockNotice(
        `Section '${secName}' is locked. You must submit '${activeSectionName}' first to unlock the next section.`
      );
    }
  };

  const triggerLockNotice = (msg) => {
    setSectionLockNotice(msg);
    setTimeout(() => {
      setSectionLockNotice('');
    }, 4500);
  };

  // Section Submission Handler
  const handleConfirmSubmitSection = () => {
    setShowSectionSubmitModal(false);

    // Mark current section as submitted
    setSubmittedSections((prev) => ({
      ...prev,
      [activeSectionName]: true
    }));

    // If more sections remain, advance
    if (activeSectionIndex < (mock.sections?.length || 1) - 1) {
      const nextIdx = activeSectionIndex + 1;
      const nextSecName = mock.sections[nextIdx];
      setActiveSectionIndex(nextIdx);

      // Jump to first question of next section
      const firstQOfNext = questions.findIndex((q) => q.section === nextSecName);
      if (firstQOfNext !== -1) {
        setCurrentIndex(firstQOfNext);
      }

      setSectionLockNotice(`✓ Section '${activeSectionName}' submitted! '${nextSecName}' is now active.`);
      setTimeout(() => setSectionLockNotice(''), 3500);
    } else {
      // Was final section: submit the entire mock test
      handleSubmitTest();
    }
  };

  // Final Test Submission
  const handleSubmitTest = async () => {
    setIsSubmitting(true);
    setShowFinalSubmitModal(false);
    setShowSectionSubmitModal(false);

    try {
      const totalSecondsAllocated =
        (mock?.mockType === 'SECTIONAL' ? 24 : (mock?.durationMinutes || 120)) * 60;
      const timeSpent = totalSecondsAllocated - timeLeft;

      const res = await fetchApi(`/mocks/${mockId}/attempt`, {
        method: 'POST',
        body: JSON.stringify({
          answers,
          timeTakenSeconds: Math.max(1, timeSpent),
          candidateName: user?.name || 'Aspirant',
          userId: user?.id || null
        })
      });

      setResult(res);
      setIsTimerRunning(false);
    } catch (err) {
      console.error('Failed to submit attempt:', err);
      alert('Error evaluating test. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '80px 0', textAlign: 'center' }}>
        <p style={{ fontSize: '1.2rem', fontWeight: 700, color: '#818cf8' }}>
          Preparing Exam Simulation Environment...
        </p>
      </div>
    );
  }

  if (!mock || questions.length === 0) {
    return (
      <div className="container" style={{ padding: '80px 0', textAlign: 'center' }}>
        <h3>Examination paper not found</h3>
        <Link href="/" className="btn btn-primary" style={{ marginTop: 20 }}>
          Return to Catalog
        </Link>
      </div>
    );
  }

  // Active section statistics for modal
  const secQuestions = currentSectionQuestions;
  const secAnsweredCount = secQuestions.filter((q) => answers[q.id] !== undefined).length;
  const secReviewCount = secQuestions.filter((q) => markedForReview[q.id]).length;
  const secUnansweredCount = secQuestions.length - secAnsweredCount;

  // Overall Statistics for question palette
  const answeredCount = Object.keys(answers).length;
  const reviewCount = Object.keys(markedForReview).filter((k) => markedForReview[k]).length;
  const visitedCount = Object.keys(visited).length;
  const unansweredCount = visitedCount - answeredCount;
  const notVisitedCount = Math.max(0, questions.length - visitedCount);

  // If Test is Evaluated & in Result View
  if (result && !reviewMode) {
    const { metrics, sectionalSummary } = result;
    return (
      <div className="container" style={{ padding: '40px 0 80px' }}>
        <div className="section-heading">
          <span className="status-pill">
            <Award size={14} />
            Scorecard
          </span>
          <h2 style={{ marginTop: 10 }}>Exam Result & Rank Estimation</h2>
          <p>{result.mockTitle}</p>
        </div>

        {/* Primary Score Card */}
        <div className="clay-card" style={{ maxWidth: 880, margin: '0 auto 30px', padding: 32 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 18,
              textAlign: 'center'
            }}
          >
            <div
              style={{
                background: '#f8fafc',
                padding: 20,
                borderRadius: 18,
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="metric-label">Net Score</span>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#0284c7', fontFamily: 'Outfit' }}>
                {metrics.score}{' '}
                <small style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ {metrics.maxMarks}</small>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: 20,
                borderRadius: 18,
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="metric-label">Percentile</span>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#059669', fontFamily: 'Outfit' }}>
                {metrics.percentile}%
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: 20,
                borderRadius: 18,
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="metric-label">Estimated Rank</span>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#4f46e5', fontFamily: 'Outfit' }}>
                #{metrics.estimatedRank}{' '}
                <small style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  / {metrics.totalCandidates}
                </small>
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: 20,
                borderRadius: 18,
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="metric-label">Accuracy</span>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#d97706', fontFamily: 'Outfit' }}>
                {metrics.accuracy}%
              </div>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 20,
              marginTop: 26,
              paddingTop: 20,
              borderTop: '1px solid var(--border-subtle)',
              fontSize: '0.88rem'
            }}
          >
            <div>
              Correct: <strong style={{ color: '#059669' }}>{metrics.correct}</strong>
            </div>
            <div>
              Incorrect: <strong style={{ color: '#e11d48' }}>{metrics.incorrect}</strong> (-0.25 each)
            </div>
            <div>
              Unattempted: <strong style={{ color: 'var(--text-dim)' }}>{metrics.unattempted}</strong>
            </div>
            <div>
              Time Taken: <strong>{formatTime(metrics.timeTakenSeconds)}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 30 }}>
            <button
              onClick={() => {
                setReviewMode(true);
                setCurrentIndex(0);
              }}
              className="btn btn-primary"
            >
              <BookOpen size={18} />
              <span>Review Solutions & Explanations</span>
            </button>

            <Link href="/" className="btn btn-soft">
              <ArrowLeft size={18} />
              <span>Back to Mock Catalog</span>
            </Link>
          </div>
        </div>

        {/* Sectional Breakdown Table */}
        <div className="clay-card" style={{ maxWidth: 880, margin: '0 auto', padding: 28, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: 16, color: 'var(--text-main)', fontWeight: 800 }}>Sectional Performance Summary</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-medium)', textAlign: 'left', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '10px 14px' }}>Section</th>
                  <th style={{ padding: '10px 14px' }}>Total</th>
                  <th style={{ padding: '10px 14px' }}>Attempted</th>
                  <th style={{ padding: '10px 14px' }}>Correct</th>
                  <th style={{ padding: '10px 14px' }}>Incorrect</th>
                  <th style={{ padding: '10px 14px' }}>Marks Scored</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(sectionalSummary || {}).map(([sec, data], idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--text-main)' }}>{sec}</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-main)' }}>{data.total}</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-main)' }}>{data.attempted}</td>
                    <td style={{ padding: '12px 14px', color: '#059669', fontWeight: 700 }}>{data.correct}</td>
                    <td style={{ padding: '12px 14px', color: '#e11d48', fontWeight: 700 }}>{data.incorrect}</td>
                    <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0284c7' }}>
                      {Number(data.score).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Active question data based on language toggle
  const qData = language === 'hi' && currentQ?.hi ? currentQ.hi : currentQ?.en;
  const isLastSection = activeSectionIndex === (mock.sections?.length || 1) - 1;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Fixed Control Bar */}
      <div className="test-runner-header" style={{ background: '#ffffff', borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, fontFamily: 'Outfit' }}>
              {mock.title}
            </h1>
            <div style={{ fontSize: '0.74rem', color: '#0284c7', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{mock.category}</span>
              <span>•</span>
              <span>{mock.mockType === 'SECTIONAL' ? 'Sectional Mock (24 Min)' : 'Full-Length Mock (2 Hours)'}</span>
              <span>•</span>
              <span style={{ color: '#d97706', fontWeight: 700 }}>Section Lock Active</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* Language Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f1f5f9', padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <Globe2 size={15} color="#4f46e5" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                style={{
                  background: language === 'en' ? '#4f46e5' : 'transparent',
                  color: language === 'en' ? '#fff' : 'var(--text-muted)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '3px 8px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                style={{
                  background: language === 'hi' ? '#4f46e5' : 'transparent',
                  color: language === 'hi' ? '#fff' : 'var(--text-muted)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '3px 8px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                हिन्दी
              </button>
            </div>

            {/* Timer Display */}
            {!result && (
              <div
                className="timer-badge"
                style={{
                  background: timeLeft < 300 ? 'rgba(239, 68, 68, 0.15)' : '#ffffff',
                  borderColor: timeLeft < 300 ? '#ef4444' : 'var(--border-subtle)',
                  color: timeLeft < 300 ? '#e11d48' : '#4f46e5',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)'
                }}
              >
                <Clock size={16} />
                <span>{formatTime(timeLeft)}</span>
              </div>
            )}

            {/* Exit/Back button */}
            <Link href="/" className="btn btn-soft btn-sm" style={{ padding: '6px 12px' }}>
              Exit
            </Link>
          </div>
        </div>
      </div>

      {/* Lock Notice Banner (Appears when user tries to swap sections) */}
      {sectionLockNotice && (
        <div
          style={{
            background: 'linear-gradient(90deg, #dc2626 0%, #ef4444 100%)',
            color: '#ffffff',
            padding: '10px 20px',
            fontSize: '0.86rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            boxShadow: '0 4px 15px rgba(220, 38, 38, 0.25)',
            transition: 'all 0.2s ease'
          }}
        >
          <AlertTriangle size={18} />
          <span>{sectionLockNotice}</span>
        </div>
      )}

      {/* Section Tabs Header (With Lock & Sequence Indicators) */}
      <div style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-subtle)', padding: '10px 0' }}>
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={13} color="#d97706" />
              <span>Strict Sectional Lock Rules: Submit Section to unlock the next part. Swapping is disabled.</span>
            </span>
            <span style={{ fontSize: '0.78rem', color: '#4f46e5', fontWeight: 700 }}>
              Section {activeSectionIndex + 1} of {mock.sections?.length || 1}
            </span>
          </div>

          <div className="section-tabs">
            {mock.sections?.map((secName, secIdx) => {
              const isCurrent = secIdx === activeSectionIndex;
              const isSubmitted = secIdx < activeSectionIndex;
              const isFutureLocked = secIdx > activeSectionIndex;

              return (
                <button
                  key={secName}
                  onClick={() => handleSectionTabClick(secIdx, secName)}
                  className={`section-tab-btn ${isCurrent ? 'active' : ''}`}
                  style={{
                    opacity: isFutureLocked ? 0.6 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: isCurrent || (result && reviewMode) ? 'pointer' : 'not-allowed',
                    border: isCurrent
                      ? '1px solid #4f46e5'
                      : isSubmitted
                      ? '1px solid rgba(5, 150, 105, 0.35)'
                      : '1px solid var(--border-subtle)',
                    background: isCurrent
                      ? '#4f46e5'
                      : isSubmitted
                      ? 'rgba(5, 150, 105, 0.1)'
                      : '#ffffff',
                    color: isCurrent
                      ? '#ffffff'
                      : isSubmitted
                      ? '#059669'
                      : 'var(--text-muted)',
                    boxShadow: isCurrent ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none'
                  }}
                  title={
                    isCurrent
                      ? 'Current Active Section'
                      : isSubmitted
                      ? 'Submitted & Locked'
                      : 'Locked until previous sections are submitted'
                  }
                >
                  {isSubmitted && <CheckCircle2 size={13} color="#059669" />}
                  {isFutureLocked && !result && <Lock size={13} color="#94a3b8" />}
                  <span>{secName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Test Runner Layout */}
      <div className="container" style={{ flex: 1, padding: '24px 0 60px' }}>
        <div
          className="test-runner-layout"
          style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 24, alignItems: 'start' }}
        >
          {/* Left Column: Question Area */}
          <div className="clay-card" style={{ padding: 28 }}>
            {/* Question Header & Marks */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 20,
                paddingBottom: 14,
                borderBottom: '1px solid var(--border-subtle)'
              }}
            >
              <div>
                <span className="status-pill status-pill-neutral" style={{ marginRight: 8 }}>
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <span style={{ fontSize: '0.84rem', color: '#38bdf8', fontWeight: 600 }}>
                  Section: {currentQ?.section}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 10, fontSize: '0.82rem' }}>
                <span style={{ color: '#34d399', fontWeight: 800 }}>+1.00</span>
                <span style={{ color: '#fb7185', fontWeight: 800 }}>-0.25</span>
              </div>
            </div>

            {/* Question Text */}
            <div style={{ marginBottom: 26 }}>
              <div
                className={language === 'hi' ? 'hindi-text' : ''}
                style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.65, whiteSpace: 'pre-line' }}
              >
                {qData?.text || currentQ?.en?.text}
              </div>
            </div>

            {/* Options */}
            <div style={{ display: 'grid', gap: 12, marginBottom: 30 }}>
              {(qData?.options || currentQ?.en?.options)?.map((optText, optIdx) => {
                const isSelected = answers[currentQ.id] === optIdx;
                const isCorrect = currentQ.correctOptionIndex === optIdx;

                let optionStyleClass = isSelected ? 'selected' : '';
                let badge = null;

                // Solution review styling
                if (result) {
                  if (isCorrect) {
                    optionStyleClass += ' correct-answer';
                    badge = <span className="status-pill" style={{ fontSize: '0.7rem' }}>Correct Answer</span>;
                  } else if (isSelected && !isCorrect) {
                    badge = <span className="status-pill status-pill-warning" style={{ fontSize: '0.7rem' }}>Your Wrong Choice</span>;
                  }
                }

                return (
                  <div
                    key={optIdx}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`option-box ${optionStyleClass}`}
                    style={result && isCorrect ? { borderColor: '#10b981', background: 'rgba(16, 185, 129, 0.15)' } : {}}
                  >
                    <div className="option-radio">
                      {isSelected && (
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className={language === 'hi' ? 'hindi-text' : ''} style={{ fontSize: '0.98rem', color: 'var(--text-main)' }}>
                        <strong style={{ marginRight: 8, color: '#4f46e5' }}>{String.fromCharCode(65 + optIdx)}.</strong>
                        {optText}
                      </div>
                      {badge && <div style={{ marginTop: 6 }}>{badge}</div>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Explanation box in review mode */}
            {result && (
              <div
                style={{
                  background: 'rgba(79, 70, 229, 0.06)',
                  padding: 18,
                  borderRadius: 16,
                  border: '1px solid rgba(79, 70, 229, 0.25)',
                  marginBottom: 26
                }}
              >
                <strong style={{ fontSize: '0.88rem', color: '#4f46e5', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Zap size={15} />
                  Verified Answer Key Explanation:
                </strong>
                <p className={language === 'hi' ? 'hindi-text' : ''} style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-main)', lineHeight: 1.6 }}>
                  {qData?.explanation || currentQ.en?.explanation}
                </p>
              </div>
            )}

            {/* Action Buttons Toolbar */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                paddingTop: 18,
                borderTop: '1px solid var(--border-subtle)'
              }}
            >
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={handlePrevious}
                  className="btn btn-soft btn-sm"
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>

                {!result && (
                  <button
                    type="button"
                    onClick={handleClearResponse}
                    disabled={answers[currentQ.id] === undefined}
                    className="btn btn-soft btn-sm"
                    style={{ opacity: answers[currentQ.id] === undefined ? 0.4 : 1 }}
                  >
                    <RotateCcw size={14} />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {!result && (
                  <button
                    type="button"
                    onClick={handleToggleReview}
                    className="btn btn-soft btn-sm"
                    style={{
                      background: markedForReview[currentQ.id] ? 'rgba(139, 92, 246, 0.25)' : undefined,
                      borderColor: markedForReview[currentQ.id] ? 'rgba(139, 92, 246, 0.5)' : undefined,
                      color: markedForReview[currentQ.id] ? '#c084fc' : undefined
                    }}
                  >
                    <Bookmark size={14} />
                    <span>{markedForReview[currentQ.id] ? 'Marked' : 'Mark for Review'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="btn btn-primary btn-sm"
                >
                  <span>Save & Next</span>
                  <ChevronRight size={16} />
                </button>

                {/* Section Submit Button */}
                {!result && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isLastSection) {
                        setShowFinalSubmitModal(true);
                      } else {
                        setShowSectionSubmitModal(true);
                      }
                    }}
                    className="btn btn-sm"
                    style={{
                      background: isLastSection
                        ? 'linear-gradient(135deg, #10b981, #059669)'
                        : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                      color: '#ffffff',
                      fontWeight: 800,
                      boxShadow: isLastSection
                        ? '0 0 16px rgba(16, 185, 129, 0.4)'
                        : '0 0 16px rgba(99, 102, 241, 0.4)',
                      border: 'none',
                      padding: '7px 16px'
                    }}
                  >
                    {isLastSection ? (
                      <>
                        <span>Submit Entire Mock</span>
                        <Send size={14} />
                      </>
                    ) : (
                      <>
                        <span>Submit Section {activeSectionIndex + 1}</span>
                        <ChevronRight size={15} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Question Palette */}
          <div className="clay-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  boxShadow: '0 0 15px rgba(99, 102, 241, 0.4)'
                }}
              >
                {user ? user.avatar : 'C'}
              </div>
              <div style={{ lineHeight: 1.2 }}>
                <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                  {user ? user.name : 'Candidate Simulation'}
                </strong>
                <div style={{ fontSize: '0.74rem', color: '#0284c7', fontWeight: 600 }}>
                  Active Section: {activeSectionName}
                </div>
              </div>
            </div>

            {/* Legend Matrix */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 8,
                padding: 12,
                borderRadius: 14,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                marginBottom: 16,
                fontSize: '0.78rem',
                color: 'var(--text-muted)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#10b981' }} />
                <span>Answered: <strong style={{ color: '#059669' }}>{answeredCount}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#f97316' }} />
                <span>Unanswered: <strong style={{ color: '#ea580c' }}>{unansweredCount}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#8b5cf6' }} />
                <span>Marked: <strong style={{ color: '#7c3aed' }}>{reviewCount}</strong></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: '#cbd5e1' }} />
                <span>Not Visited: <strong>{notVisitedCount}</strong></span>
              </div>
            </div>

            {/* Section Lock Status Box */}
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 10,
                background: 'rgba(217, 119, 6, 0.08)',
                border: '1px solid rgba(217, 119, 6, 0.25)',
                fontSize: '0.75rem',
                color: '#b45309',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600
              }}
            >
              <Lock size={14} color="#d97706" />
              <span>Section swapping locked. Submit active section to open next.</span>
            </div>

            {/* Question Matrix */}
            <h4 style={{ fontSize: '0.9rem', marginBottom: 10, color: 'var(--text-main)', display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>Palette ({activeSectionName})</span>
              <span style={{ fontSize: '0.78rem', color: '#4f46e5' }}>
                {secAnsweredCount}/{secQuestions.length} done
              </span>
            </h4>

            {/* Questions list for active section */}
            <div className="palette-grid" style={{ maxHeight: 280, overflowY: 'auto', paddingRight: 4 }}>
              {currentSectionQuestions.map((q, idx) => {
                const globalIdx = questions.findIndex((g) => g.id === q.id);
                const isCurrent = currentIndex === globalIdx;
                const isAns = answers[q.id] !== undefined;
                const isRev = markedForReview[q.id];
                const isVis = visited[q.id];

                let cls = 'palette-notvisited';
                if (isRev) {
                  cls = 'palette-review';
                } else if (isAns) {
                  cls = 'palette-answered';
                } else if (isVis) {
                  cls = 'palette-unanswered';
                }

                if (isCurrent) cls += ' palette-current';

                return (
                  <button
                    key={q.id}
                    onClick={() => handleJumpToQuestion(q)}
                    className={`palette-btn ${cls}`}
                    title={`Question ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Bottom Actions */}
            {!result ? (
              <button
                type="button"
                onClick={() => {
                  if (isLastSection) {
                    setShowFinalSubmitModal(true);
                  } else {
                    setShowSectionSubmitModal(true);
                  }
                }}
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 20 }}
              >
                {isLastSection ? 'Final Submit Entire Mock' : `Submit Section ${activeSectionIndex + 1}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="btn btn-soft"
                style={{ width: '100%', marginTop: 20 }}
              >
                View Scorecard
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Submit Section (Part 1 -> Part 2 transition) */}
      {showSectionSubmitModal && (
        <div className="modal-overlay" onClick={() => setShowSectionSubmitModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, background: '#ffffff', border: '1px solid var(--border-medium)', color: 'var(--text-main)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'rgba(217, 119, 6, 0.1)',
                  border: '1px solid rgba(217, 119, 6, 0.3)',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Lock size={22} color="#d97706" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontWeight: 800 }}>
                  Submit & Lock Section {activeSectionIndex + 1}?
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 600 }}>{activeSectionName}</span>
              </div>
            </div>

            {/* Section Stats Summary */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                textAlign: 'center',
                padding: '14px 10px',
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                marginBottom: 16
              }}
            >
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#059669' }}>{secAnsweredCount}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Answered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ea580c' }}>{secUnansweredCount}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Unanswered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#7c3aed' }}>{secReviewCount}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Review</div>
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: 'rgba(225, 29, 72, 0.08)',
                border: '1px solid rgba(225, 29, 72, 0.25)',
                color: '#e11d48',
                fontSize: '0.82rem',
                lineHeight: 1.5,
                marginBottom: 20
              }}
            >
              <strong>⚠ Permanent Section Lock:</strong> Once you submit this section, it will be locked permanently. You will immediately proceed to Section {activeSectionIndex + 2} (
              {mock.sections[activeSectionIndex + 1] || 'Next Section'}) and <u>cannot return to change answers</u>.
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                onClick={() => setShowSectionSubmitModal(false)}
                className="btn btn-soft"
                style={{ flex: 1 }}
              >
                Return to Questions
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmitSection}
                className="btn btn-primary"
                style={{ flex: 1, background: 'linear-gradient(135deg, #f59e0b, #d97706)', border: 'none' }}
              >
                Confirm & Lock Section ➔
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal before Final Submit */}
      {showFinalSubmitModal && (
        <div className="modal-overlay" onClick={() => setShowFinalSubmitModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, background: '#ffffff', border: '1px solid var(--border-medium)', color: 'var(--text-main)' }}>
            <h3 style={{ marginTop: 0, fontSize: '1.3rem', color: 'var(--text-main)', fontWeight: 800 }}>Submit Complete Examination Paper?</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6 }}>
              You are about to submit the final section of <strong>{mock.title}</strong>.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                textAlign: 'center',
                padding: 16,
                borderRadius: 14,
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                marginBottom: 20
              }}
            >
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669' }}>{answeredCount}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Answered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#ea580c' }}>{unansweredCount}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Unanswered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#7c3aed' }}>{reviewCount}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Review</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                onClick={() => setShowFinalSubmitModal(false)}
                className="btn btn-soft"
                style={{ flex: 1 }}
              >
                Resume Test
              </button>
              <button
                type="button"
                onClick={handleSubmitTest}
                disabled={isSubmitting}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                {isSubmitting ? 'Evaluating Score...' : 'Submit & See Rank'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
