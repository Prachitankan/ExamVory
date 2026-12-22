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
  AlertCircle,
  Eye,
  Info,
  ChevronDown,
  ChevronUp,
  User,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { fetchApi } from '../../../utils/api';
import { useAuth } from '../../../context/AuthContext';
import {
  renderFormattedText,
  stripOptionNumberPrefix,
  isHindiDominantText,
  isEnglishOnlyText
} from '../../../utils/formatText';

// Candidate Cartoon/CBT Avatar matching the authentic TCS iON reference images
const CandidateAvatar = ({ name, avatar }) => (
  <div style={{ position: 'relative', width: 64, height: 64, margin: '0 auto', overflow: 'hidden', borderRadius: 12 }}>
    {avatar && typeof avatar === 'string' && avatar.length > 2 ? (
      <img
        src={avatar}
        alt={name || 'Candidate'}
        style={{ width: '100%', height: '100%', borderRadius: 12, objectFit: 'cover', border: '2px solid #0072bc' }}
      />
    ) : (
      <svg width="100%" height="100%" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ borderRadius: 12, display: 'block' }}>
        <rect width="100" height="100" rx="16" fill="#bbf7d0" />
        {/* Body / Green shirt */}
        <path d="M15 100C15 76 30 70 50 70C70 70 85 76 85 100H15Z" fill="#15803d" />
        <path d="M42 70L50 82L58 70H42Z" fill="#166534" />
        {/* Neck */}
        <rect x="43" y="56" width="14" height="16" rx="4" fill="#a16207" />
        {/* Head */}
        <ellipse cx="50" cy="42" rx="20" ry="22" fill="#a16207" />
        {/* Curly Hair */}
        <path d="M30 40C30 25 38 18 50 18C62 18 70 25 70 40C68 32 60 28 50 28C40 28 32 32 30 40Z" fill="#18181b" />
        <circle cx="34" cy="28" r="7" fill="#18181b" />
        <circle cx="44" cy="22" r="7" fill="#18181b" />
        <circle cx="56" cy="22" r="7" fill="#18181b" />
        <circle cx="66" cy="28" r="7" fill="#18181b" />
        {/* Eyes */}
        <circle cx="43" cy="42" r="2.5" fill="#ffffff" />
        <circle cx="43" cy="42" r="1.5" fill="#000000" />
        <circle cx="57" cy="42" r="2.5" fill="#ffffff" />
        <circle cx="57" cy="42" r="1.5" fill="#000000" />
        {/* Mouth */}
        <path d="M46 52C48 55 52 55 54 52" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )}
  </div>
);

export default function TestSimulationPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading, beginAuthTransition } = useAuth();
  const mockId = params.id;

  const [mock, setMock] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Pre-test Flow State: 'instructions' -> 'declaration' -> 'exam'
  const [instructionStep, setInstructionStep] = useState('instructions');
  const [declarationAgreed, setDeclarationAgreed] = useState(false);

  // Fullscreen Lock State (cannot exit until test is submitted)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);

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
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // Modals & Evaluation
  const [showSectionSubmitModal, setShowSectionSubmitModal] = useState(false);
  const [showFinalSubmitModal, setShowFinalSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null); // When submitted, holds full evaluation
  const [reviewMode, setReviewMode] = useState(false); // To inspect question solutions

  // Anti-Cheating & Exam Security: Disable Selection, Copy, Cut, Paste, Right Click, Shortcuts
  useEffect(() => {
    const preventDefaultAction = (e) => {
      e.preventDefault();
      return false;
    };

    const handleKeyDown = (e) => {
      // Prevent Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+U, Ctrl+S, Ctrl+P, Ctrl+A
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 's', 'p', 'a'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        return false;
      }
      // Prevent F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))
      ) {
        e.preventDefault();
        return false;
      }
    };

    document.addEventListener('contextmenu', preventDefaultAction);
    document.addEventListener('copy', preventDefaultAction);
    document.addEventListener('cut', preventDefaultAction);
    document.addEventListener('paste', preventDefaultAction);
    document.addEventListener('selectstart', preventDefaultAction);
    document.addEventListener('dragstart', preventDefaultAction);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', preventDefaultAction);
      document.removeEventListener('copy', preventDefaultAction);
      document.removeEventListener('cut', preventDefaultAction);
      document.removeEventListener('paste', preventDefaultAction);
      document.removeEventListener('selectstart', preventDefaultAction);
      document.removeEventListener('dragstart', preventDefaultAction);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Fullscreen Helper Functions
  const getActiveFullscreenElement = () =>
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null;

  const enterFullScreen = () => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(() => {});
    } else if (elem.webkitRequestFullscreen) {
      elem.webkitRequestFullscreen();
    } else if (elem.mozRequestFullScreen) {
      elem.mozRequestFullScreen();
    } else if (elem.msRequestFullscreen) {
      elem.msRequestFullscreen();
    }
  };

  const exitFullScreen = () => {
    if (!getActiveFullscreenElement()) return;
    if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.mozCancelFullScreen) {
      document.mozCancelFullScreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
  };

  // Enforce fullscreen while the exam is active; automatically exit once submitted
  useEffect(() => {
    const syncFullscreen = () => {
      const active = Boolean(getActiveFullscreenElement());
      setIsFullscreen(active);
      if (instructionStep === 'exam' && !result && !active) {
        setFullscreenExitCount((c) => c + 1);
      }
    };

    const handleLockedKeyDown = (e) => {
      if (instructionStep === 'exam' && !result && (e.key === 'Escape' || e.key === 'F11')) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    const handleBeforeUnload = (e) => {
      if (instructionStep === 'exam' && !result) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    setIsFullscreen(Boolean(getActiveFullscreenElement()));

    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    document.addEventListener('mozfullscreenchange', syncFullscreen);
    document.addEventListener('MSFullscreenChange', syncFullscreen);
    document.addEventListener('keydown', handleLockedKeyDown, true);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
      document.removeEventListener('mozfullscreenchange', syncFullscreen);
      document.removeEventListener('MSFullscreenChange', syncFullscreen);
      document.removeEventListener('keydown', handleLockedKeyDown, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [instructionStep, result]);

  useEffect(() => {
    if (result) {
      exitFullScreen();
    }
  }, [result]);

  // Load mock and questions (requires login)
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      exitFullScreen();
      beginAuthTransition({
        mode: 'auth_required',
        targetPath: '/login',
        message: 'Login required',
        subMessage: 'Sign in or register to attempt this mock test',
        waitingForReady: false
      });
      router.replace(`/login?next=${encodeURIComponent(`/test/${mockId}`)}`);
      return;
    }

    async function loadTest() {
      try {
        setLoading(true);
        setLoadError(null);
        const data = await fetchApi(`/mocks/${mockId}`);
        setMock(data.mock);
        setQuestions(data.questions || []);

        if (data.mock) {
          const isSectionalTimer = Boolean(data.mock.rules?.sectionalTimer);
          if (isSectionalTimer) {
            const secDuration =
              data.mock.rules?.sectionalDurationMinutes ||
              (data.mock.sections?.length > 0
                ? Math.round(data.mock.durationMinutes / data.mock.sections.length)
                : 15);
            setTimeLeft(secDuration * 60);
          } else {
            const isSectional =
              data.mock.mockType === 'SECTIONAL' ||
              (data.mock.durationMinutes && data.mock.durationMinutes <= 30);
            const totalMinutes = isSectional ? 24 : (data.mock.durationMinutes || 120);
            setTimeLeft(totalMinutes * 60);
          }
          setActiveSectionIndex(0);
        }
      } catch (err) {
        if (err?.status === 401) {
          exitFullScreen();
          beginAuthTransition({
            mode: 'auth_required',
            targetPath: '/login',
            message: 'Session expired',
            subMessage: 'Please sign in again to attempt this mock test',
            waitingForReady: false
          });
          router.replace(`/login?next=${encodeURIComponent(`/test/${mockId}`)}`);
          return;
        }
        console.error('Failed to load test:', err);
        setLoadError(
          err.data?.pendingReview
            ? 'This mock test is currently pending Administrator security verification and is not open to candidates yet.'
            : (err.data?.error || 'Examination paper not found')
        );
      } finally {
        setLoading(false);
      }
    }
    loadTest();
  }, [mockId, user, authLoading, beginAuthTransition, router]);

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
    if (!result && currentSectionQuestions.length > 0 && instructionStep === 'exam') {
      const activeQ = questions[currentIndex];
      if (!activeQ || activeQ.section !== activeSectionName) {
        const firstIdx = questions.findIndex((q) => q.section === activeSectionName);
        if (firstIdx !== -1) {
          setCurrentIndex(firstIdx);
        }
      }
    }
  }, [activeSectionName, currentSectionQuestions, currentIndex, questions, result, instructionStep]);

  // Mark current question as visited once exam has started
  useEffect(() => {
    if (instructionStep === 'exam' && questions.length > 0 && questions[currentIndex]) {
      const qId = questions[currentIndex].id;
      setVisited((prev) => ({ ...prev, [qId]: true }));
    }
  }, [currentIndex, questions, instructionStep]);

  // Timer countdown: runs ONLY when instructionStep === 'exam' and timer is running
  useEffect(() => {
    if (!isTimerRunning || result || instructionStep !== 'exam') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          const isSectionalTimer = Boolean(mock?.rules?.sectionalTimer);
          if (isSectionalTimer && activeSectionIndex < (mock.sections?.length || 1) - 1) {
            handleConfirmSubmitSection();
            const secDuration = mock?.rules?.sectionalDurationMinutes || 15;
            return secDuration * 60;
          } else {
            clearInterval(timer);
            handleSubmitTest(); // Auto-submit on time expiry
            return 0;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerRunning, result, mock, activeSectionIndex, instructionStep]);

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

  const handleSaveAndNext = () => {
    if (!currentQ || result) return;
    setMarkedForReview((prev) => ({
      ...prev,
      [currentQ.id]: false
    }));
    handleNext();
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQ || result) return;
    setMarkedForReview((prev) => ({
      ...prev,
      [currentQ.id]: true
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
    } else {
      // Last question in section: prompt section submit
      const isLastSection = activeSectionIndex >= (mock.sections?.length || 1) - 1;
      if (isLastSection) {
        setShowFinalSubmitModal(true);
      } else {
        setShowSectionSubmitModal(true);
      }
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

  // Section Tab Click: strict sequential locking check
  const handleSectionTabClick = (secIdx, secName) => {
    if (result && reviewMode) {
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

      // Reset sectional timer if active
      if (mock?.rules?.sectionalTimer) {
        const secDuration = mock?.rules?.sectionalDurationMinutes || 15;
        setTimeLeft(secDuration * 60);
      }

      // Jump to first question of next section
      const firstQOfNext = questions.findIndex((q) => q.section === nextSecName);
      if (firstQOfNext !== -1) {
        setCurrentIndex(firstQOfNext);
      }

      setSectionLockNotice(`✓ Section '${activeSectionName}' submitted! '${nextSecName}' is now active.`);
      setTimeout(() => setSectionLockNotice(''), 3500);
    } else {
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
      exitFullScreen();
    } catch (err) {
      console.error('Failed to submit attempt:', err);
      alert('Error evaluating test. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Start Exam trigger after declaration agreement
  const handleStartExam = () => {
    if (!declarationAgreed) return;
    enterFullScreen();
    setInstructionStep('exam');
    setIsTimerRunning(true);
  };

  if (loading) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#ffffff',
          display: 'grid',
          placeItems: 'center',
          zIndex: 9999
        }}
      >
        <p style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0072bc', fontFamily: 'Arial, sans-serif' }}>
          Preparing Exam Simulation Environment...
        </p>
      </div>
    );
  }

  if (!mock || questions.length === 0) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999
        }}
      >
        <h3 style={{ fontFamily: 'Arial, sans-serif', maxWidth: 520, textAlign: 'center', padding: '0 20px', color: '#0f172a' }}>
          {loadError || 'Examination paper not found'}
        </h3>
        <Link href="/" className="btn btn-primary" style={{ marginTop: 20 }}>
          Return to Catalog
        </Link>
      </div>
    );
  }

  // Active section statistics
  const secQuestions = currentSectionQuestions;
  const secAnsweredCount = secQuestions.filter((q) => answers[q.id] !== undefined && !markedForReview[q.id]).length;
  const secReviewOnlyCount = secQuestions.filter((q) => answers[q.id] === undefined && markedForReview[q.id]).length;
  const secAnsAndReviewCount = secQuestions.filter((q) => answers[q.id] !== undefined && markedForReview[q.id]).length;
  const secNotVisitedCount = secQuestions.filter((q) => !visited[q.id]).length;
  const secNotAnsweredCount = secQuestions.filter((q) => visited[q.id] && answers[q.id] === undefined && !markedForReview[q.id]).length;

  // Overall Statistics for question palette
  const answeredCount = Object.keys(answers).length;
  const reviewCount = Object.keys(markedForReview).filter((k) => markedForReview[k]).length;
  const visitedCount = Object.keys(visited).length;
  const unansweredCount = visitedCount - answeredCount;
  const notVisitedCount = Math.max(0, questions.length - visitedCount);

  const isLastSection = activeSectionIndex >= (mock.sections?.length || 1) - 1;
  const candidateDisplayName = user?.name || 'nvp';

  // Section rows breakdown for Step 2
  const sectionBreakdown = (mock.sections || ['General']).map((secName, idx) => {
    const qCount = questions.filter((q) => q.section === secName).length || 20;
    const marks = qCount * (mock?.rules?.correctMarks || 1);
    return {
      srN: idx + 1,
      sectionName: secName,
      questions: qCount,
      marks: marks
    };
  });

  const totalQuestionsSum = sectionBreakdown.reduce((acc, curr) => acc + curr.questions, 0);
  const totalMarksSum = sectionBreakdown.reduce((acc, curr) => acc + curr.marks, 0);
  const totalExamDuration = mock.durationMinutes || 120;

  // Format Question Text and Options according to selected language (honestly detects single-language papers)
  const enObj = currentQ?.en?.text ? currentQ.en : null;
  const hiObj = currentQ?.hi?.text ? currentQ.hi : null;
  const hasDistinctTranslation = Boolean(
    enObj && hiObj && enObj.text.trim() !== hiObj.text.trim()
  );
  const qData = hasDistinctTranslation
    ? (language === 'hi' ? hiObj : enObj)
    : (language === 'hi' ? (hiObj || enObj || currentQ) : (enObj || hiObj || currentQ));
  const displayQuestionText = qData?.text || currentQ?.en?.text || currentQ?.hi?.text || currentQ?.text || '';
  const displayOptions = qData?.options || currentQ?.en?.options || currentQ?.hi?.options || currentQ?.options || [];
  const isShowingHindiScript = isHindiDominantText(displayQuestionText);
  const isShowingEnglishOnly = isEnglishOnlyText(displayQuestionText);
  const missingRequestedLang =
    !hasDistinctTranslation && language === 'en' && isShowingHindiScript
      ? 'en'
      : !hasDistinctTranslation && language === 'hi' && isShowingEnglishOnly
      ? 'hi'
      : null;

  // =========================================================================
  // VIEW: RESULT & SCORECARD VIEW
  // =========================================================================
  if (result && !reviewMode) {
    const { metrics, sectionalSummary } = result;
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#f8fafc',
          zIndex: 9999,
          overflowY: 'auto',
          padding: '40px 20px 80px',
          fontFamily: 'Arial, Helvetica, "Segoe UI", sans-serif'
        }}
      >
        <div style={{ maxWidth: 880, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <span
              style={{
                background: '#e0f2fe',
                color: '#0369a1',
                padding: '4px 14px',
                borderRadius: 999,
                fontSize: '0.82rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Award size={14} />
              Scorecard
            </span>
            <h2 style={{ margin: '10px 0 4px', fontSize: '1.8rem', fontWeight: 800, color: '#0f172a' }}>
              Exam Result & Rank Estimation
            </h2>
            <p style={{ color: '#64748b', margin: 0 }}>{result.mockTitle}</p>
          </div>

          {/* Primary Score Card */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              border: '1px solid #cbd5e1',
              padding: 28,
              boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
              marginBottom: 24
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 16,
                textAlign: 'center'
              }}
            >
              <div style={{ background: '#f8fafc', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Net Score</span>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#0072bc' }}>
                  {metrics.score} <small style={{ fontSize: '1rem', color: '#94a3b8' }}>/ {metrics.maxMarks}</small>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Percentile</span>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#16a34a' }}>
                  {metrics.percentile}%
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Estimated Rank</span>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#4f46e5' }}>
                  #{metrics.estimatedRank} <small style={{ fontSize: '0.8rem', color: '#94a3b8' }}>/ {metrics.totalCandidates}</small>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Accuracy</span>
                <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#d97706' }}>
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
                marginTop: 24,
                paddingTop: 18,
                borderTop: '1px solid #e2e8f0',
                fontSize: '0.88rem'
              }}
            >
              <div>Correct: <strong style={{ color: '#16a34a' }}>{metrics.correct}</strong></div>
              <div>Incorrect: <strong style={{ color: '#dc2626' }}>{metrics.incorrect}</strong> (-0.25 each)</div>
              <div>Unattempted: <strong style={{ color: '#64748b' }}>{metrics.unattempted}</strong></div>
              <div>Time Taken: <strong>{formatTime(metrics.timeTakenSeconds)}</strong></div>
            </div>

            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 26 }}>
              <button
                onClick={() => {
                  setReviewMode(true);
                  setCurrentIndex(0);
                }}
                className="btn btn-primary"
                style={{ background: '#0072bc', borderColor: '#0072bc', padding: '10px 20px', fontWeight: 700 }}
              >
                <BookOpen size={18} />
                <span>Review Solutions & Explanations</span>
              </button>

              <Link href="/" className="btn btn-soft" style={{ padding: '10px 20px', fontWeight: 700 }}>
                <ArrowLeft size={18} />
                <span>Back to Mock Catalog</span>
              </Link>
            </div>
          </div>

          {/* Sectional Performance Table */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              border: '1px solid #cbd5e1',
              padding: 24,
              boxShadow: '0 4px 20px rgba(0,0,0,0.06)'
            }}
          >
            <h3 style={{ fontSize: '1.1rem', marginBottom: 16, color: '#0f172a', fontWeight: 800 }}>
              Sectional Performance Summary
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="cbt-section-table">
                <thead>
                  <tr>
                    <th>Section</th>
                    <th>Questions</th>
                    <th>Attempted</th>
                    <th>Correct</th>
                    <th>Incorrect</th>
                    <th>Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {sectionalSummary?.map((sec) => (
                    <tr key={sec.section}>
                      <td style={{ fontWeight: 700 }}>{sec.section}</td>
                      <td>{sec.totalQuestions}</td>
                      <td>{sec.attempted}</td>
                      <td style={{ color: '#16a34a', fontWeight: 700 }}>{sec.correct}</td>
                      <td style={{ color: '#dc2626', fontWeight: 700 }}>{sec.incorrect}</td>
                      <td style={{ fontWeight: 800, color: '#0072bc' }}>{sec.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: STEP 1 - PRE-TEST GENERAL INSTRUCTIONS (Image 1 & 2)
  // =========================================================================
  if (instructionStep === 'instructions' && !result) {
    return (
      <div
        className="cbt-container"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          background: '#ffffff',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          fontFamily: 'Arial, Helvetica, "Segoe UI", sans-serif'
        }}
      >
        {/* Top Header Bar */}
        <div className="cbt-top-bar" style={{ background: '#1e293b', borderBottom: '2px solid #0f172a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fbbf24' }}>
              {mock.title} {mock.shift ? `| ${mock.shift}` : ''}
            </span>
            {!mock.isPublished && (
              <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#dc2626', color: '#fff', padding: '3px 8px', borderRadius: 4 }}>
                ADMIN PREVIEW (PENDING VERIFICATION)
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
              <span style={{ color: '#cbd5e1' }}>View in :</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                style={{
                  background: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: 4,
                  padding: '2px 8px',
                  fontSize: '0.82rem',
                  fontWeight: 600
                }}
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Scrollable Instructions Container */}
          <div className="cbt-instructions-scroll">
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px' }}>
                Instructions
              </h2>
              <p style={{ fontSize: '0.92rem', color: '#475569', fontWeight: 600, margin: 0 }}>
                Please read the instructions carefully
              </p>
            </div>

            <div style={{ maxWidth: 960, margin: '0 auto', fontSize: '0.94rem', color: '#1e293b' }}>
              {/* General Instructions */}
              <h4 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>
                General Instructions:
              </h4>

              <ol style={{ paddingLeft: 22, margin: '0 0 20px', display: 'grid', gap: 14 }}>
                <li>
                  Total duration of examination is <strong>{totalExamDuration}</strong> minutes.
                </li>
                <li>
                  The clock is set by the exam server. The countdown timer at the top right corner of the screen
                  displays the time remaining for you to complete the examination. When the timer reaches zero, the
                  examination ends by itself. You need not terminate the examination or submit your paper.
                </li>
                <li>
                  The Question Palette displayed on the right side of the screen shows the status of each question using
                  one of the following symbols:
                  <div style={{ display: 'grid', gap: 10, margin: '14px 0 10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="cbt-instruction-badge cbt-badge-notvisited">1</span>
                      <span>You have not visited the question yet.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="cbt-instruction-badge cbt-badge-notanswered">3</span>
                      <span>You have not answered the question.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="cbt-instruction-badge cbt-badge-answered">5</span>
                      <span>You have answered the question.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="cbt-instruction-badge cbt-badge-review">7</span>
                      <span>You have NOT answered the question, but have marked the question for review.</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="cbt-instruction-badge cbt-badge-ans-review">9</span>
                      <span>
                        You have answered the question, but marked it for review (will not be considered for
                        evaluation).
                      </span>
                    </div>
                  </div>
                </li>
                <li>
                  The <strong>Marked for Review</strong> status for a question simply indicates you would like to look
                  at that question again.
                </li>
              </ol>

              {/* Navigating to a Question */}
              <h4 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a', margin: '22px 0 12px' }}>
                Navigating to a Question:
              </h4>
              <ol start="5" style={{ paddingLeft: 22, margin: '0 0 20px', display: 'grid', gap: 10 }}>
                <li>
                  To answer a question, do the following:
                  <ol type="a" style={{ paddingLeft: 20, marginTop: 8, display: 'grid', gap: 8 }}>
                    <li>
                      Click on the question number in the Question Palette at the right of your screen to go to that
                      numbered question directly. Note that using this option <strong>does NOT save your answer</strong>{' '}
                      to the current question.
                    </li>
                    <li>
                      Click on <strong>Save & Next</strong> to save your answer for the current question and then go to
                      the next question.
                    </li>
                    <li>
                      Click on <strong>Mark for Review & Next</strong> to save your answer for the current question,
                      mark it for review, and then go to the next question.
                    </li>
                  </ol>
                </li>
              </ol>

              {/* Answering a Question */}
              <h4 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a', margin: '22px 0 12px' }}>
                Answering a Question:
              </h4>
              <ol start="6" style={{ paddingLeft: 22, margin: '0 0 20px', display: 'grid', gap: 8 }}>
                <li>To select your answer, click on the button of one of the options.</li>
                <li>
                  To deselect your chosen answer, click on the button of the chosen option again or click on the{' '}
                  <strong>Clear Response</strong> button.
                </li>
                <li>To change your chosen answer, click on the button of another option.</li>
                <li>
                  To save your answer, you <strong>MUST</strong> click on the <strong>Save & Next</strong> button.
                </li>
                <li>
                  To mark the question for review, click on the <strong>Mark for Review & Next</strong> button.
                </li>
              </ol>

              {/* Navigating through Sections */}
              <h4 style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a', margin: '22px 0 12px' }}>
                Navigating through Sections:
              </h4>
              <ol start="11" style={{ paddingLeft: 22, margin: '0 0 24px', display: 'grid', gap: 8 }}>
                <li>
                  Sections in this question paper are displayed on the top bar of the screen. Questions in a section can
                  be viewed by clicking on the section name. The section you are currently viewing is highlighted.
                </li>
                <li>
                  After clicking the <strong>Save & Next</strong> button on the last question of a section, you will{' '}
                  <strong>automatically</strong> be taken to the first question of the next section.
                </li>
                <li>
                  You can move between sections and questions anytime during the examination, as permitted by the exam
                  settings, within the time allowed.
                </li>
                <li>
                  The summary of the current section (Answered, Not Answered, Marked for Review, Not Visited) is shown
                  above the question palette.
                </li>
              </ol>

              <p style={{ marginTop: 16, fontWeight: 700, color: '#0072bc' }}>
                Click on <strong>Next</strong> to choose your mock settings and begin.
              </p>
            </div>
          </div>

          {/* Right Candidate Card Box */}
          <div
            style={{
              width: 170,
              borderLeft: '1px solid #cbd5e1',
              background: '#f8fafc',
              padding: '24px 12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              flexShrink: 0
            }}
          >
            <div className="cbt-candidate-card">
              <CandidateAvatar name={candidateDisplayName} avatar={user?.avatar} />
              <div className="cbt-candidate-name">{candidateDisplayName}</div>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Next Button */}
        <div className="cbt-bottom-bar" style={{ justifyContent: 'flex-end', padding: '10px 24px' }}>
          <button
            type="button"
            onClick={() => setInstructionStep('declaration')}
            className="btn btn-primary"
            style={{
              background: '#0072bc',
              borderColor: '#0072bc',
              padding: '8px 24px',
              fontSize: '0.92rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              borderRadius: 4
            }}
          >
            <span>Next</span>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: STEP 2 - EXAM PATTERN & DECLARATION (Image 3 & 4)
  // =========================================================================
  if (instructionStep === 'declaration' && !result) {
    return (
      <div
        className="cbt-container"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          background: '#ffffff',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          fontFamily: 'Arial, Helvetica, "Segoe UI", sans-serif'
        }}
      >
        {/* Top Header Bar */}
        <div className="cbt-top-bar" style={{ background: '#1e293b', borderBottom: '2px solid #0f172a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fbbf24' }}>
              {mock.title} {mock.shift ? `| ${mock.shift}` : ''}
            </span>
            {!mock.isPublished && (
              <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#dc2626', color: '#fff', padding: '3px 8px', borderRadius: 4 }}>
                ADMIN PREVIEW (PENDING VERIFICATION)
              </span>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Scrollable Pattern Table & Form */}
          <div className="cbt-instructions-scroll">
            <div style={{ maxWidth: 960, margin: '0 auto' }}>
              {/* Section Pattern Table */}
              <div style={{ overflowX: 'auto', marginBottom: 20 }}>
                <table className="cbt-section-table">
                  <thead>
                    <tr>
                      <th style={{ width: 60, textAlign: 'center' }}>SrN</th>
                      <th>Section Name</th>
                      <th style={{ width: 140, textAlign: 'center' }}>No. of Questions</th>
                      <th style={{ width: 100, textAlign: 'center' }}>Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionBreakdown.map((row) => (
                      <tr key={row.srN}>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{row.srN}</td>
                        <td style={{ fontWeight: 600 }}>{row.sectionName}</td>
                        <td style={{ textAlign: 'center' }}>{row.questions}</td>
                        <td style={{ textAlign: 'center' }}>{row.marks}</td>
                      </tr>
                    ))}
                    <tr style={{ background: '#f1f5f9', fontWeight: 800 }}>
                      <td style={{ textAlign: 'center' }}>Total</td>
                      <td></td>
                      <td style={{ textAlign: 'center' }}>{totalQuestionsSum}</td>
                      <td style={{ textAlign: 'center' }}>{totalMarksSum}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Badges Bar: Qs | Time | Marks */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 16,
                  marginBottom: 20,
                  flexWrap: 'wrap'
                }}
              >
                <span
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    padding: '6px 14px',
                    borderRadius: 6,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#0f172a'
                  }}
                >
                  📝 {totalQuestionsSum} Qs
                </span>
                <span
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    padding: '6px 14px',
                    borderRadius: 6,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#0f172a'
                  }}
                >
                  ⏱ {totalExamDuration} min
                </span>
                <span
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    padding: '6px 14px',
                    borderRadius: 6,
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#0f172a'
                  }}
                >
                  🏆 {totalMarksSum} Marks
                </span>
              </div>

              {/* Language Selection */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  flexWrap: 'wrap',
                  marginBottom: 8
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 700 }}>
                  <span>🌐 Choose your default language :</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    style={{
                      background: '#ffffff',
                      border: '1.5px solid #0072bc',
                      borderRadius: 4,
                      padding: '4px 10px',
                      fontSize: '0.86rem',
                      fontWeight: 700,
                      color: '#0f172a'
                    }}
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#dc2626', fontWeight: 600, marginBottom: 20 }}>
                Please note all questions will appear in your default language. This language can be changed for a
                particular question later on.
              </p>

              {/* Declaration Checkbox Card */}
              <div
                style={{
                  background: '#eff6ff',
                  border: '1.5px solid #bfdbfe',
                  borderRadius: 6,
                  padding: 16,
                  marginBottom: 24
                }}
              >
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={declarationAgreed}
                    onChange={(e) => setDeclarationAgreed(e.target.checked)}
                    style={{
                      width: 18,
                      height: 18,
                      marginTop: 2,
                      cursor: 'pointer',
                      accentColor: '#0072bc'
                    }}
                  />
                  <span style={{ fontSize: '0.84rem', color: '#1e3a8a', lineHeight: 1.6, fontWeight: 500 }}>
                    I have read and understood the instructions. All computer hardware allotted to me are in proper
                    working condition. I declare that I am not in possession of / not wearing / not carrying any
                    prohibited gadget like mobile phone, bluetooth devices etc. / any prohibited material with me into
                    the Examination Hall. I agree that in case of not adhering to the instructions, I shall be liable to
                    be debarred from this Test and/or to disciplinary action, which may include ban from future Tests /
                    Examinations.
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* Right Candidate Card Box */}
          <div
            style={{
              width: 170,
              borderLeft: '1px solid #cbd5e1',
              background: '#f8fafc',
              padding: '24px 12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              flexShrink: 0
            }}
          >
            <div className="cbt-candidate-card">
              <CandidateAvatar name={candidateDisplayName} avatar={user?.avatar} />
              <div className="cbt-candidate-name">{candidateDisplayName}</div>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Previous and Start Exam */}
        <div className="cbt-bottom-bar" style={{ padding: '10px 24px' }}>
          <button
            type="button"
            onClick={() => setInstructionStep('instructions')}
            className="btn btn-soft"
            style={{
              padding: '8px 20px',
              fontSize: '0.88rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderRadius: 4
            }}
          >
            <ChevronLeft size={18} />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={handleStartExam}
            disabled={!declarationAgreed}
            className="btn btn-primary"
            style={{
              background: declarationAgreed ? '#0072bc' : '#94a3b8',
              borderColor: declarationAgreed ? '#0072bc' : '#94a3b8',
              cursor: declarationAgreed ? 'pointer' : 'not-allowed',
              padding: '8px 24px',
              fontSize: '0.92rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              borderRadius: 4,
              boxShadow: declarationAgreed ? '0 3px 10px rgba(0, 114, 188, 0.3)' : 'none'
            }}
          >
            <span>Start Exam</span>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW: STEP 3 - AUTHENTIC CBT EXAM SIMULATOR (Matching Image 1)
  // =========================================================================
  return (
    <div
      className="cbt-container"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        background: '#ffffff',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        fontFamily: 'Arial, Helvetica, "Segoe UI", sans-serif'
      }}
    >
      {/* Top Section Tabs Navigation Bar */}
      <div
        style={{
          background: '#f3f4f6',
          borderBottom: '1px solid #d1d5db',
          padding: '6px 16px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        {/* Section Tabs */}
        <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 6, flex: 1 }}>
          {(mock.sections || ['General']).map((secName, secIdx) => {
            const isCurrent = secIdx === activeSectionIndex;
            const isSubmitted = secIdx < activeSectionIndex;
            const isFutureLocked = secIdx > activeSectionIndex;

            return (
              <button
                key={secName}
                onClick={() => handleSectionTabClick(secIdx, secName)}
                style={{
                  position: 'relative',
                  padding: '7px 16px',
                  borderRadius: '4px 4px 0 0',
                  border: isCurrent ? '1px solid #0072bc' : '1px solid #d1d5db',
                  borderBottom: isCurrent ? 'none' : '1px solid #d1d5db',
                  background: isCurrent ? '#0072bc' : '#ffffff',
                  color: isCurrent ? '#ffffff' : '#374151',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: isCurrent || (result && reviewMode) ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap'
                }}
                title={
                  isCurrent
                    ? 'Current Active Section'
                    : isSubmitted
                    ? 'Submitted & Locked'
                    : 'Locked until previous sections are submitted'
                }
              >
                <span>{secName}</span>
                <span
                  style={{
                    background: isCurrent ? 'rgba(255,255,255,0.25)' : '#e0f2fe',
                    color: isCurrent ? '#ffffff' : '#0284c7',
                    borderRadius: '50%',
                    width: 15,
                    height: 15,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 800
                  }}
                >
                  ℹ
                </span>
                {isSubmitted && <CheckCircle2 size={13} color={isCurrent ? '#ffffff' : '#16a34a'} />}
                {isFutureLocked && !result && <Lock size={12} color="#9ca3af" />}

                {/* Downward triangle indicator matching Image 1 */}
                {isCurrent && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: -6,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: 0,
                      height: 0,
                      borderLeft: '6px solid transparent',
                      borderRight: '6px solid transparent',
                      borderTop: '6px solid #0072bc',
                      zIndex: 10
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Top Right Candidate Profile (Text Only - No Overlapping Avatar) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '5px 12px',
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: 6,
            marginBottom: 6,
            flexShrink: 0
          }}
        >
          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#0072bc', whiteSpace: 'nowrap' }}>
              {candidateDisplayName}
            </div>
            <div style={{ fontSize: '0.64rem', color: '#94a3b8', fontWeight: 600 }}>@Examvory</div>
          </div>
        </div>
      </div>

      {/* Lock Notice Banner */}
      {sectionLockNotice && (
        <div
          style={{
            background: '#dc2626',
            color: '#ffffff',
            padding: '6px 16px',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8
          }}
        >
          <AlertTriangle size={15} />
          <span>{sectionLockNotice}</span>
        </div>
      )}

      {/* Sub Header Strip: Question No. + Marks + View In + Timer (Matching Image 1) */}
      <div
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #e5e7eb',
          padding: '8px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        {/* Left: Question No. 1 */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontSize: '15px', fontWeight: 800, color: '#111827' }}>
            Question No.
          </span>
          <span style={{ fontSize: '19px', fontWeight: 800, color: '#0072bc' }}>
            {currentIndex + 1}
          </span>
        </div>

        {/* Right: Correct Marks | Negative Marks | View in | Time Left | Fullscreen Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ fontSize: '13px', color: '#374151' }}>
            <span>Correct Marks: </span>
            <strong style={{ color: '#0072bc', fontWeight: 800 }}>
              +{mock?.rules?.correctMarks || 1}
            </strong>
            <span style={{ color: '#9ca3af', margin: '0 6px' }}>|</span>
            <span>Negative Marks: </span>
            <strong style={{ color: '#dc2626', fontWeight: 800 }}>
              -{mock?.rules?.negativeMarks || 0.25}
            </strong>
          </div>

          {/* View in Language Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '13px' }}>
            <span style={{ color: '#0072bc', fontWeight: 600 }}>View in :</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              style={{
                border: '1px solid #0072bc',
                borderRadius: 4,
                padding: '2px 8px',
                fontSize: '13px',
                fontWeight: 600,
                background: '#ffffff',
                color: '#111827',
                cursor: 'pointer'
              }}
            >
              <option value="en">
                {!hasDistinctTranslation && isShowingHindiScript ? 'English (N/A — Hindi only)' : 'English'}
              </option>
              <option value="hi">
                {!hasDistinctTranslation && isShowingEnglishOnly ? 'Hindi (N/A — English only)' : 'Hindi'}
              </option>
            </select>
          </div>

          {/* Time Left Badge */}
          {!result && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#111827' }}>
                Time Left :
              </span>
              <span
                style={{
                  background: timeLeft < 180 ? '#dc2626' : '#0072bc',
                  color: '#ffffff',
                  padding: '3px 12px',
                  borderRadius: 4,
                  fontWeight: 800,
                  fontSize: '15px',
                  fontFamily: 'monospace',
                  letterSpacing: '0.05em',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)'
                }}
              >
                {formatTime(timeLeft)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main CBT Layout: Question Area + Palette Sidebar */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Column: Watermarked Question Area */}
        <div
          className="cbt-watermark"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            padding: '24px 32px'
          }}
        >
          {/* Subtle Diagonal Watermark Overlay matching Image 1 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: 0.05,
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='320' height='160' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext x='50%25' y='50%25' fill='%230072bc' font-size='16' font-weight='700' font-family='sans-serif' text-anchor='middle' transform='rotate(-25 160 80)'%3E%40Examvory%3C/text%3E%3C/svg%3E")`,
              backgroundRepeat: 'repeat',
              zIndex: 1
            }}
          />

          {/* Question Statement Text */}
          <div style={{ position: 'relative', zIndex: 2, marginBottom: 20 }}>
            {missingRequestedLang && (
              <div
                role="note"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 12,
                  padding: '5px 10px',
                  borderRadius: 6,
                  background: '#fffbeb',
                  border: '1px solid #fcd34d',
                  color: '#92400e',
                  fontSize: '12px',
                  fontWeight: 600
                }}
              >
                <Info size={14} />
                <span>
                  {missingRequestedLang === 'en'
                    ? 'English translation is not available in the source paper for this question — showing original Hindi text.'
                    : 'Hindi translation is not available in the source paper for this question — showing original English text.'}
                </span>
              </div>
            )}

            <div
              className={isShowingHindiScript ? 'hindi-text' : ''}
              style={{
                fontSize: '14.5px',
                fontWeight: 500,
                color: '#1f2937',
                lineHeight: 1.65,
                whiteSpace: 'pre-line'
              }}
            >
              {renderFormattedText(displayQuestionText)}
            </div>
          </div>

          {/* Options: Clean Inline Radio Items (No Option Numbers) */}
          <div style={{ position: 'relative', zIndex: 2, display: 'grid', gap: 14, margin: '14px 0 28px', maxWidth: 800 }}>
            {displayOptions.map((optText, optIdx) => {
              const isSelected = answers[currentQ.id] === optIdx;
              const sol = result?.detailedSolutions?.find((s) => s.id === currentQ.id);
              const isCorrect = (sol?.correctOptionIndex ?? currentQ.correctOptionIndex) === optIdx;
              const cleanedOpt = stripOptionNumberPrefix(optText);

              return (
                <div
                  key={optIdx}
                  onClick={() => handleSelectOption(optIdx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    padding: '4px 8px',
                    borderRadius: 4,
                    userSelect: 'none',
                    background: isSelected ? 'rgba(0, 114, 188, 0.06)' : 'transparent',
                    transition: 'background 0.15s ease'
                  }}
                >
                  {/* Circular radio button */}
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      border: `2px solid ${isSelected ? '#0072bc' : '#94a3b8'}`,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      background: '#ffffff'
                    }}
                  >
                    {isSelected && (
                      <div
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: '#0072bc'
                        }}
                      />
                    )}
                  </div>

                  {/* Option text only (no leading 1., 2., 3., 4.) */}
                  <div style={{ fontSize: '14.5px', color: '#1f2937', lineHeight: 1.5 }}>
                    <span className={isHindiDominantText(cleanedOpt) ? 'hindi-text' : ''}>
                      {renderFormattedText(cleanedOpt)}
                    </span>

                    {/* Result badge if reviewing */}
                    {result && isCorrect && (
                      <span
                        style={{
                          marginLeft: 10,
                          background: '#16a34a',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 3
                        }}
                      >
                        ✓ Correct Answer
                      </span>
                    )}
                    {result && isSelected && !isCorrect && (
                      <span
                        style={{
                          marginLeft: 10,
                          background: '#dc2626',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 3
                        }}
                      >
                        ✕ Your Choice
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explanation in Review Mode */}
          {result && (
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                background: '#f0fdf4',
                border: '1px solid #86efac',
                padding: 16,
                borderRadius: 6,
                marginBottom: 24,
                maxWidth: 800
              }}
            >
              <strong style={{ fontSize: '13px', color: '#166534', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Zap size={15} />
                Answer Key Explanation:
              </strong>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#14532d', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                {(() => {
                  const sol = result?.detailedSolutions?.find((s) => s.id === currentQ.id);
                  const expText =
                    (language === 'hi' ? sol?.hi?.explanation : sol?.en?.explanation) ||
                    sol?.explanation ||
                    qData?.explanation ||
                    currentQ?.en?.explanation ||
                    currentQ?.hi?.explanation ||
                    'No detailed explanation provided for this question.';
                  return renderFormattedText(expText);
                })()}
              </p>
            </div>
          )}

          {/* Bottom Action Bar of Question Canvas */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              marginTop: 'auto',
              paddingTop: 16,
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            {/* Left Action Buttons */}
            <div style={{ display: 'flex', gap: 10 }}>
              {!result && (
                <>
                  <button
                    type="button"
                    onClick={handleMarkForReviewAndNext}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#374151',
                      padding: '6px 14px',
                      fontSize: '13px',
                      fontWeight: 600,
                      borderRadius: 4,
                      cursor: 'pointer'
                    }}
                  >
                    Mark for Review & Next
                  </button>

                  <button
                    type="button"
                    onClick={handleClearResponse}
                    disabled={answers[currentQ.id] === undefined}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#374151',
                      padding: '6px 14px',
                      fontSize: '13px',
                      fontWeight: 600,
                      borderRadius: 4,
                      cursor: answers[currentQ.id] === undefined ? 'not-allowed' : 'pointer',
                      opacity: answers[currentQ.id] === undefined ? 0.45 : 1
                    }}
                  >
                    Clear Response
                  </button>
                </>
              )}
            </div>

            {/* Right Action Buttons */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={handlePrevious}
                style={{
                  background: '#e2e8f0',
                  color: '#374151',
                  border: '1px solid #cbd5e1',
                  padding: '6px 16px',
                  fontSize: '13px',
                  fontWeight: 600,
                  borderRadius: 4,
                  cursor: 'pointer'
                }}
              >
                Previous
              </button>

              <button
                type="button"
                onClick={handleSaveAndNext}
                style={{
                  background: '#0072bc',
                  border: 'none',
                  color: '#ffffff',
                  padding: '6px 20px',
                  fontSize: '13px',
                  fontWeight: 700,
                  borderRadius: 4,
                  cursor: 'pointer'
                }}
              >
                Save & Next
              </button>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Question Palette (Always Visible) */}
        <div
          style={{
            width: 320,
            borderLeft: '1px solid #cbd5e1',
            background: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0
          }}
        >
            {/* Status Summary Chips Matrix (TCS iON authentic) */}
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="cbt-instruction-badge cbt-badge-answered" style={{ width: 22, height: 22, fontSize: '0.75rem' }}>
                    {secAnsweredCount}
                  </span>
                  <span style={{ color: '#15803d', fontWeight: 700 }}>Answered</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="cbt-instruction-badge cbt-badge-notanswered" style={{ width: 22, height: 22, fontSize: '0.75rem' }}>
                    {secNotAnsweredCount}
                  </span>
                  <span style={{ color: '#b91c1c', fontWeight: 700 }}>Not Answered</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="cbt-instruction-badge cbt-badge-notvisited" style={{ width: 22, height: 22, fontSize: '0.75rem' }}>
                    {secNotVisitedCount}
                  </span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>Not Visited</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="cbt-instruction-badge cbt-badge-review" style={{ width: 22, height: 22, fontSize: '0.75rem' }}>
                    {secReviewOnlyCount}
                  </span>
                  <span style={{ color: '#7c3aed', fontWeight: 700 }}>Marked for Review</span>
                </div>
              </div>

              {/* Answered & Marked for Review chip */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: '0.74rem' }}>
                <span className="cbt-instruction-badge cbt-badge-ans-review" style={{ width: 22, height: 22, fontSize: '0.75rem' }}>
                  {secAnsAndReviewCount}
                </span>
                <span style={{ color: '#7c3aed', fontWeight: 600, lineHeight: 1.2 }}>
                  Answered & Marked for Review (will not be considered for evaluation)
                </span>
              </div>
            </div>

            {/* Active Section Banner */}
            <div
              style={{
                background: '#0072bc',
                color: '#ffffff',
                padding: '8px 12px',
                fontWeight: 700,
                fontSize: '13px',
                textAlign: 'center'
              }}
            >
              {activeSectionName}
            </div>

            {/* Choose a Question Title */}
            <div
              style={{
                background: '#f3f4f6',
                padding: '6px 12px',
                borderBottom: '1px solid #e2e8f0',
                fontSize: '12px',
                fontWeight: 700,
                color: '#374151'
              }}
            >
              Choose a Question
            </div>

            {/* Question Palette Number Grid */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px 10px',
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 8,
                alignContent: 'start'
              }}
            >
              {currentSectionQuestions.map((q, idx) => {
                const globalIdx = questions.findIndex((g) => g.id === q.id);
                const isCurrent = currentIndex === globalIdx;
                const isAns = answers[q.id] !== undefined;
                const isRev = markedForReview[q.id];
                const isVis = visited[q.id];

                let badgeCls = 'cbt-badge-notvisited';
                if (isRev && isAns) {
                  badgeCls = 'cbt-badge-ans-review';
                } else if (isRev) {
                  badgeCls = 'cbt-badge-review';
                } else if (isAns) {
                  badgeCls = 'cbt-badge-answered';
                } else if (isVis) {
                  badgeCls = 'cbt-badge-notanswered';
                }

                return (
                  <button
                    key={q.id}
                    onClick={() => handleJumpToQuestion(q)}
                    className={`cbt-instruction-badge ${badgeCls}`}
                    style={{
                      width: '100%',
                      height: 38,
                      margin: 0,
                      cursor: 'pointer',
                      border: isCurrent ? '2px solid #0072bc' : undefined,
                      boxShadow: isCurrent ? '0 0 0 2px #38bdf8' : undefined
                    }}
                    title={`Question ${idx + 1}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Bottom of Palette: Submit Section Button */}
            {!result ? (
              <div style={{ padding: 12, borderTop: '1px solid #cbd5e1', background: '#f8fafc' }}>
                <button
                  type="button"
                  onClick={() => {
                    if (isLastSection) {
                      setShowFinalSubmitModal(true);
                    } else {
                      setShowSectionSubmitModal(true);
                    }
                  }}
                  style={{
                    width: '100%',
                    background: '#0072bc',
                    border: 'none',
                    color: '#ffffff',
                    padding: '8px 12px',
                    fontWeight: 700,
                    fontSize: '13px',
                    borderRadius: 4,
                    cursor: 'pointer'
                  }}
                >
                  {isLastSection ? 'Submit Entire Mock' : 'Submit Section'}
                </button>
              </div>
            ) : (
              <div style={{ padding: 12, borderTop: '1px solid #cbd5e1', background: '#f8fafc' }}>
                <button
                  type="button"
                  onClick={() => setReviewMode(false)}
                  className="btn btn-soft"
                  style={{ width: '100%', padding: '8px 12px', fontWeight: 800 }}
                >
                  View Scorecard
                </button>
              </div>
            )}
          </div>
      </div>

      {/* Fullscreen Enforcement Blocking Overlay (Active Test Only) */}
      {!result && instructionStep === 'exam' && !isFullscreen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="fullscreen-lock-title"
          aria-describedby="fullscreen-lock-desc"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            background: 'rgba(15, 23, 42, 0.96)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              background: '#ffffff',
              borderRadius: 14,
              padding: '28px 26px',
              textAlign: 'center',
              border: '1px solid #cbd5e1',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)'
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#fee2e2',
                border: '1px solid #fca5a5',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16
              }}
            >
              <Maximize2 size={26} color="#dc2626" />
            </div>

            <h2
              id="fullscreen-lock-title"
              style={{ margin: '0 0 8px', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}
            >
              Fullscreen Mode Required
            </h2>

            <p
              id="fullscreen-lock-desc"
              style={{ margin: '0 0 18px', fontSize: '0.9rem', color: '#475569', lineHeight: 1.6 }}
            >
              You cannot exit fullscreen until you submit this mock test. The window will return to normal mode automatically after submission.
            </p>

            {fullscreenExitCount > 0 && (
              <div
                style={{
                  marginBottom: 18,
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: '#fffbeb',
                  border: '1px solid #fcd34d',
                  color: '#92400e',
                  fontSize: '0.8rem',
                  fontWeight: 700
                }}
              >
                Fullscreen exit detected ({fullscreenExitCount} {fullscreenExitCount === 1 ? 'time' : 'times'}).
              </div>
            )}

            <button
              type="button"
              onClick={enterFullScreen}
              autoFocus
              style={{
                width: '100%',
                padding: '11px 18px',
                borderRadius: 8,
                border: 'none',
                background: '#0072bc',
                color: '#ffffff',
                fontSize: '0.94rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              Resume Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Submit Section */}
      {showSectionSubmitModal && (
        <div className="modal-overlay" onClick={() => setShowSectionSubmitModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: '#fef3c7',
                  border: '1px solid #f59e0b',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Lock size={22} color="#b45309" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a', fontWeight: 800 }}>
                  Submit & Lock Section {activeSectionIndex + 1}?
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#0072bc', fontWeight: 600 }}>{activeSectionName}</span>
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
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                marginBottom: 16
              }}
            >
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#16a34a' }}>{secAnsweredCount}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Answered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#dc2626' }}>{secNotAnsweredCount}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Unanswered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#7c3aed' }}>{secReviewOnlyCount + secAnsAndReviewCount}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>Review</div>
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 6,
                background: '#fff1f2',
                border: '1px solid #fecdd3',
                color: '#be123c',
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
                style={{ flex: 1, borderRadius: 4 }}
              >
                Return to Questions
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmitSection}
                className="btn btn-primary"
                style={{ flex: 1, background: '#0072bc', borderColor: '#0072bc', borderRadius: 4 }}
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
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <h3 style={{ marginTop: 0, fontSize: '1.3rem', color: '#0f172a', fontWeight: 800 }}>
              Submit Complete Examination Paper?
            </h3>
            <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.6 }}>
              You are about to submit the final section of <strong>{mock.title}</strong>.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                textAlign: 'center',
                padding: 16,
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                marginBottom: 20
              }}
            >
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#16a34a' }}>{answeredCount}</div>
                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Answered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#dc2626' }}>{unansweredCount}</div>
                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Unanswered</div>
              </div>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#7c3aed' }}>{reviewCount}</div>
                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>Review</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                onClick={() => setShowFinalSubmitModal(false)}
                className="btn btn-soft"
                style={{ flex: 1, borderRadius: 4 }}
              >
                Resume Test
              </button>
              <button
                type="button"
                onClick={handleSubmitTest}
                disabled={isSubmitting}
                className="btn btn-primary"
                style={{ flex: 1, background: '#0072bc', borderColor: '#0072bc', borderRadius: 4 }}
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
