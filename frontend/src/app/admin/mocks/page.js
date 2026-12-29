'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  Database,
  Lock,
  Trash2,
  RefreshCw,
  X,
  UploadCloud,
  PlayCircle,
  Sparkles,
  Layers,
  BookOpen,
  AlertTriangle,
  FileCheck,
  CheckCheck,
  Zap,
  Info,
  Eye,
  PauseCircle,
  CheckSquare,
  Square,
  Plus,
  Edit3
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { fetchApi } from '../../../utils/api';
import {
  ALL_EXAM_CATEGORIES,
  DSSSB_EXAM_CATEGORIES,
  SSC_EXAM_CATEGORIES,
  BANKING_EXAM_CATEGORIES
} from '../../../utils/categories';
import MockReviewModal from '../../../components/MockReviewModal';
import ExamPatternModal from '../../../components/ExamPatternModal';

export default function AdminMockHandlePage() {
  const router = useRouter();
  const { user, loading: authLoading, authTransition } = useAuth();

  // Mode & Tabs: 'pyp' | 'practice' | 'pendingReview' | 'published' | 'questionBank' | 'patterns'
  const [activeTab, setActiveTab] = useState('pyp');

  // Core Catalog Data States
  const [adminMocks, setAdminMocks] = useState([]);
  const [mockCounts, setMockCounts] = useState({ all: 0, pending: 0, published: 0 });
  const [loadingMocks, setLoadingMocks] = useState(true);
  const [msg, setMsg] = useState({ text: '', type: '' });

  // Filters & Selection for Pending / Published tabs
  const [mockSearch, setMockSearch] = useState('');
  const [mockTypeFilter, setMockTypeFilter] = useState('ALL');
  const [mockCategoryFilter, setMockCategoryFilter] = useState('ALL');
  const [selectedMockIds, setSelectedMockIds] = useState([]);

  // Question-by-Question Review Modal State
  const [reviewingMockId, setReviewingMockId] = useState(null);

  // Bulk / Clear Modals State
  const [showClearMocksModal, setShowClearMocksModal] = useState(null); // null | 'PENDING_REVIEW' | 'PUBLISHED' | 'ALL'
  const [isClearingMocks, setIsClearingMocks] = useState(false);
  const [isApprovingBulk, setIsApprovingBulk] = useState(false);
  const [singleActionMockId, setSingleActionMockId] = useState(null);
  const [confirmDeleteSingleMock, setConfirmDeleteSingleMock] = useState(null); // { id, title } | null

  // Exam Patterns States
  const [examPatterns, setExamPatterns] = useState([]);
  const [showPatternModal, setShowPatternModal] = useState(false);
  const [editingPattern, setEditingPattern] = useState(null); // null = add new
  const [confirmDeletePattern, setConfirmDeletePattern] = useState(null); // { id, name }
  const [isDeletingPattern, setIsDeletingPattern] = useState(false);

  // Question Bank States
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankStats, setBankStats] = useState(null);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [showClearBankModal, setShowClearBankModal] = useState(false);
  const [isClearingBank, setIsClearingBank] = useState(false);

  // Full-page Animated Scanner & Loader States
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingTitle, setProcessingTitle] = useState('Processing Document');
  const [processingStatus, setProcessingStatus] = useState('');

  // ==========================================================
  // MODE 1: PREVIOUS YEAR PAPER (PYP) AUTO-DETECT STATES
  // ==========================================================
  const pypFileInputRef = useRef(null);
  const [pypFile, setPypFile] = useState(null);
  const [pypTargetExam, setPypTargetExam] = useState('');
  const [pypTargetCategory, setPypTargetCategory] = useState('');
  const [pypResult, setPypResult] = useState(null);
  const [showPypConfirmModal, setShowPypConfirmModal] = useState(false);
  const [isSavingPypDrafts, setIsSavingPypDrafts] = useState(false);

  // ==========================================================
  // MODE 2: PRACTICE PAPER (QUESTION BANK ENGINE) STATES
  // ==========================================================
  const practiceFileInputRef = useRef(null);
  const [practiceFile, setPracticeFile] = useState(null);
  const [practiceMainExam, setPracticeMainExam] = useState('SSC'); // 'SSC' | 'BANKING' | 'DSSSB'
  const [practiceSubCategory, setPracticeSubCategory] = useState(SSC_EXAM_CATEGORIES[0]?.name || 'SSC CGL (Combined Graduate Level)');
  const [practiceCustomCategory, setPracticeCustomCategory] = useState('');
  const [practiceResult, setPracticeResult] = useState(null);
  const [showPracticeConfirmModal, setShowPracticeConfirmModal] = useState(false);
  const [isConfirmingPracticeGen, setIsConfirmingPracticeGen] = useState(false);
  const [isDiscardingPractice, setIsDiscardingPractice] = useState(false);
  const [optPracticeFull, setOptPracticeFull] = useState(true);
  const [optPracticeSectional, setOptPracticeSectional] = useState(true);

  const isLoggingOut = authTransition?.mode === 'logout';

  useEffect(() => {
    if (!authLoading && !user && !isLoggingOut) {
      router.replace('/login');
    }
  }, [user, authLoading, isLoggingOut, router]);

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadMocksData();
      loadExamPatterns();
      loadQuestionBank();
    }
  }, [user?.id, user?.role]);

  // Keep practice target sub-category synced when main exam group changes
  useEffect(() => {
    if (practiceMainExam === 'SSC') {
      setPracticeSubCategory(SSC_EXAM_CATEGORIES[0]?.name || 'SSC CGL (Combined Graduate Level)');
    } else if (practiceMainExam === 'BANKING') {
      setPracticeSubCategory(BANKING_EXAM_CATEGORIES[0]?.name || 'IBPS PO / Management Trainee');
    } else if (practiceMainExam === 'DSSSB') {
      setPracticeSubCategory(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
    }
    setPracticeCustomCategory('');
  }, [practiceMainExam]);

  const practiceCategoryOptions = useMemo(() => {
    if (practiceMainExam === 'SSC') return SSC_EXAM_CATEGORIES;
    if (practiceMainExam === 'BANKING') return BANKING_EXAM_CATEGORIES;
    if (practiceMainExam === 'DSSSB') return DSSSB_EXAM_CATEGORIES;
    return ALL_EXAM_CATEGORIES;
  }, [practiceMainExam]);

  const loadMocksData = async () => {
    setLoadingMocks(true);
    try {
      const res = await fetchApi('/admin/mocks');
      if (res) {
        setAdminMocks(res.mocks || []);
        setMockCounts(res.counts || { all: 0, pending: 0, published: 0 });
      }
    } catch (err) {
      console.error('Failed to load admin mocks:', err);
      setMsg({ text: 'Failed to load mocks data: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setLoadingMocks(false);
    }
  };

  const loadExamPatterns = async () => {
    try {
      const res = await fetchApi('/admin/exam-patterns');
      if (res && res.patterns) {
        setExamPatterns(res.patterns);
      }
    } catch (err) {
      console.error('Failed to load patterns:', err);
    }
  };

  const handleSaveExamPattern = async (payload, isEditing) => {
    const res = isEditing
      ? await fetchApi(`/admin/exam-patterns/${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        })
      : await fetchApi('/admin/exam-patterns', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

    if (res && res.success) {
      const syncInfo =
        res.syncedMocksCount > 0
          ? ` Synced ${res.syncedMocksCount} matching mock(s).`
          : '';
      setMsg({
        text: `${isEditing ? 'Updated' : 'Created'} exam pattern "${res.pattern?.name}".${syncInfo}`,
        type: 'success'
      });
      setShowPatternModal(false);
      setEditingPattern(null);
      await loadExamPatterns();
      await loadMocksData();
    } else {
      throw new Error(res?.error || 'Could not save exam pattern.');
    }
  };

  const handleDeleteExamPattern = async () => {
    if (!confirmDeletePattern) return;
    setIsDeletingPattern(true);
    try {
      const res = await fetchApi(
        `/admin/exam-patterns/${encodeURIComponent(confirmDeletePattern.id)}`,
        { method: 'DELETE' }
      );
      setMsg({
        text: res?.message || `Deleted exam pattern "${confirmDeletePattern.name}".`,
        type: 'success'
      });
      setConfirmDeletePattern(null);
      await loadExamPatterns();
    } catch (err) {
      setMsg({
        text: err.message || 'Failed to delete exam pattern.',
        type: 'error'
      });
    } finally {
      setIsDeletingPattern(false);
    }
  };

  const loadQuestionBank = async (page = 1) => {
    setBankLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '30'
      });
      if (bankSearch.trim()) params.append('search', bankSearch.trim());

      const res = await fetchApi(`/admin/question-bank?${params.toString()}`);
      if (res) {
        setBankQuestions(res.questions || []);
        setBankStats(res.stats || null);
      }
    } catch (err) {
      console.error('Failed to load question bank:', err);
      setMsg({ text: 'Failed to load question bank: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setBankLoading(false);
    }
  };

  // ==========================================================
  // MODE 1 HANDLERS: PYP SCAN -> QUEUE IN PENDING VERIFICATION
  // ==========================================================
  const handleScanPypPdf = async () => {
    if (!pypFile) {
      setMsg({ text: 'Please select an authentic Previous Year Paper (PYP) PDF file.', type: 'error' });
      return;
    }

    setIsProcessing(true);
    setProcessingTitle('Scanning Previous Year Paper (PYP)');
    setProcessingStatus('Reading document stream & scanning shift headers...');
    setMsg({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('pdf', pypFile);
      if (pypTargetExam.trim()) {
        formData.append('exam', pypTargetExam.trim());
      }
      if (pypTargetCategory.trim()) {
        formData.append('category', pypTargetCategory.trim());
      }
      formData.append('paperType', 'FULL');

      const statusTimer = setTimeout(() => {
        setProcessingStatus('Detecting exam shifts, dates, and bilingual question sections...');
      }, 1500);

      const res = await fetchApi('/admin/mocks/upload-pdf', {
        method: 'POST',
        body: formData
      });
      clearTimeout(statusTimer);

      if (res && res.success) {
        setPypResult(res);
        setShowPypConfirmModal(true);
        setMsg({
          text: `Paper scanned! Detected ${res.isMultiShift ? `${res.totalShifts} shift(s)` : '1 paper'}. Confirm below to generate drafts for verification.`,
          type: 'success'
        });
      }
    } catch (err) {
      console.error('PYP Scan error:', err);
      setMsg({ text: 'PYP Scan failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleSavePypToPending = async () => {
    if (!pypResult || !pypResult.stagedMocks) return;
    setIsSavingPypDrafts(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/mocks/publish-from-pdf', {
        method: 'POST',
        body: JSON.stringify({
          stagedMocks: pypResult.stagedMocks
        })
      });

      setShowPypConfirmModal(false);
      setPypResult(null);
      setPypFile(null);
      if (pypFileInputRef.current) pypFileInputRef.current.value = '';

      setMsg({
        text: `🛡️ Created ${res.fullMocksCount || 0} Full Mock(s) and ${res.sectionalMocksCount || 0} Sectional Mock(s) in Pending Verification! Please inspect each question & answer before approving for public release.`,
        type: 'success'
      });

      await loadMocksData();
      setActiveTab('pendingReview');
    } catch (err) {
      console.error('PYP Save error:', err);
      setMsg({ text: 'Failed to create draft mocks: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsSavingPypDrafts(false);
    }
  };

  const handleDiscardPyp = () => {
    setShowPypConfirmModal(false);
    setPypResult(null);
    setPypFile(null);
    if (pypFileInputRef.current) pypFileInputRef.current.value = '';
    setMsg({ text: 'PYP paper preview discarded. No mocks were created.', type: 'error' });
  };

  // ==========================================================
  // MODE 2 HANDLERS: PRACTICE PAPER -> QUEUE IN PENDING VERIFICATION
  // ==========================================================
  const activePracticePattern = examPatterns.find(p => p.examType?.toUpperCase() === practiceMainExam.toUpperCase()) || examPatterns[0];

  const handleAnalyzePracticePdf = async () => {
    if (!practiceFile) {
      setMsg({ text: 'Please select a practice paper PDF file.', type: 'error' });
      return;
    }

    const chosenSubCat =
      practiceSubCategory === '__CUSTOM__' ? practiceCustomCategory.trim() : practiceSubCategory;
    if (!chosenSubCat) {
      setMsg({ text: 'Please choose or enter a Target Exam Category.', type: 'error' });
      return;
    }

    setIsProcessing(true);
    setProcessingTitle(`Analyzing Practice Paper for ${practiceMainExam}`);
    setProcessingStatus('Extracting practice questions & streaming into memory...');
    setMsg({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('pdf', practiceFile);
      formData.append('examPatternId', activePracticePattern?.id || '');
      formData.append('mainCategory', practiceMainExam);
      formData.append('subCategories', JSON.stringify([chosenSubCat]));
      formData.append('isPYQ', false);
      formData.append('targetSection', 'ALL');

      const statusTimer = setTimeout(() => {
        setProcessingStatus(`Validating sections against official ${practiceMainExam} pattern and calculating test capacity...`);
      }, 1500);

      const res = await fetchApi('/admin/mocks/analyze-pdf', {
        method: 'POST',
        body: formData
      });
      clearTimeout(statusTimer);

      if (res && res.success) {
        setPracticeResult(res);
        setOptPracticeFull(res.mockCapability.isFullMockReady);
        setOptPracticeSectional(res.mockCapability.possibleSectionalMocks > 0);
        setShowPracticeConfirmModal(true);
        setMsg({ text: 'Practice paper analyzed! Verify the blueprint in the popup.', type: 'success' });
      }
    } catch (err) {
      console.error('Analyze practice PDF error:', err);
      if (err.data?.isWrongPdf) {
        setMsg({
          text: `❌ WRONG PDF DETECTED: ${err.data.error || 'The sections in this file do not match the required taxonomy for ' + practiceMainExam + '. Staged questions have been purged.'}`,
          type: 'error'
        });
      } else {
        setMsg({ text: 'Analysis failed: ' + (err.data?.error || err.message), type: 'error' });
      }
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleConfirmPracticeGeneration = async () => {
    if (!practiceResult) return;
    setIsConfirmingPracticeGen(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/mocks/confirm-generation', {
        method: 'POST',
        body: JSON.stringify({
          batchId: practiceResult.batchId,
          patternId: practiceResult.pattern.id,
          mainCategory: practiceResult.mainCategory,
          subCategories: practiceResult.subCategories,
          isPYQ: false,
          examYear: new Date().getFullYear(),
          examDate: new Date().toLocaleDateString('en-GB'),
          shift: 'Practice Set',
          shiftTiming: 'Flexible',
          generateFull: optPracticeFull,
          generateSectional: optPracticeSectional
        })
      });

      setShowPracticeConfirmModal(false);
      setPracticeResult(null);
      setPracticeFile(null);
      if (practiceFileInputRef.current) practiceFileInputRef.current.value = '';

      setMsg({
        text: `🛡️ ${res.message || 'Practice mocks created in Pending Verification! Inspect questions & answers before approving.'}`,
        type: 'success'
      });

      await Promise.all([loadMocksData(), loadQuestionBank()]);
      setActiveTab('pendingReview');
    } catch (err) {
      console.error('Confirm generation error:', err);
      setMsg({ text: 'Failed to create mock tests: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsConfirmingPracticeGen(false);
    }
  };

  const handleDiscardPracticeBatch = async () => {
    if (!practiceResult) return;
    setIsDiscardingPractice(true);
    try {
      await fetchApi('/admin/mocks/discard-batch', {
        method: 'POST',
        body: JSON.stringify({ batchId: practiceResult.batchId })
      });

      setShowPracticeConfirmModal(false);
      setPracticeResult(null);
      setPracticeFile(null);
      if (practiceFileInputRef.current) practiceFileInputRef.current.value = '';

      setMsg({
        text: 'Practice upload cancelled. All staged questions purged from Question Bank and memory.',
        type: 'error'
      });
      await loadQuestionBank();
    } catch (err) {
      console.error('Discard batch error:', err);
    } finally {
      setIsDiscardingPractice(false);
    }
  };

  // ==========================================================
  // VERIFICATION, APPROVAL, UNPUBLISH & DELETE HANDLERS
  // ==========================================================
  const handleApproveSingleMock = async (mock) => {
    setSingleActionMockId(mock.id);
    setMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/approve`, { method: 'POST' });
      setMsg({
        text: `🎉 ${res.message || `Approved and published "${mock.title}"!`}`,
        type: 'success'
      });
      setSelectedMockIds(prev => prev.filter(id => id !== mock.id));
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Approval failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSingleActionMockId(null);
    }
  };

  const handleUnpublishSingleMock = async (mock) => {
    setSingleActionMockId(mock.id);
    setMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/unpublish`, { method: 'POST' });
      setMsg({
        text: res.message || `"${mock.title}" moved back to Pending Verification.`,
        type: 'success'
      });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Unpublish failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSingleActionMockId(null);
    }
  };

  const handleDeleteSingleMock = async () => {
    if (!confirmDeleteSingleMock) return;
    const { id, title } = confirmDeleteSingleMock;
    setSingleActionMockId(id);
    try {
      await fetchApi(`/admin/mocks/${id}`, { method: 'DELETE' });
      setConfirmDeleteSingleMock(null);
      setSelectedMockIds(prev => prev.filter(item => item !== id));
      setMsg({ text: `🗑️ Deleted complete mock test "${title}".`, type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Failed to delete mock: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSingleActionMockId(null);
    }
  };

  const handleBulkApproveMocks = async (approveAllPending = false) => {
    setIsApprovingBulk(true);
    setMsg({ text: '', type: '' });
    try {
      const res = await fetchApi('/admin/mocks/approve-bulk', {
        method: 'POST',
        body: JSON.stringify({
          mockIds: selectedMockIds,
          approveAllPending
        })
      });
      setSelectedMockIds([]);
      setMsg({ text: `🎉 ${res.message}`, type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Bulk approval failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsApprovingBulk(false);
    }
  };

  const handleClearMocksScope = async () => {
    if (!showClearMocksModal) return;
    setIsClearingMocks(true);
    try {
      const res = await fetchApi('/admin/mocks/clear-all', {
        method: 'POST',
        body: JSON.stringify({ scope: showClearMocksModal })
      });
      setShowClearMocksModal(null);
      setSelectedMockIds([]);
      setMsg({ text: `🗑️ ${res.message}`, type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Failed to clear mock tests: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsClearingMocks(false);
    }
  };

  // Question Bank Clear Handler
  const handleClearEntireQuestionBank = async () => {
    setIsClearingBank(true);
    try {
      const res = await fetchApi('/admin/question-bank/clear', {
        method: 'POST',
        body: JSON.stringify({})
      });
      setShowClearBankModal(false);
      setMsg({
        text: `🗑️ ${res.message || 'Question Bank cleared successfully.'}`,
        type: 'success'
      });
      await loadQuestionBank(1);
    } catch (err) {
      console.error('Clear Question Bank error:', err);
      setMsg({ text: 'Failed to clear Question Bank: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIsClearingBank(false);
    }
  };

  // Filtered lists for Pending Verification & Published tabs
  const activeMockStatusTab = activeTab === 'pendingReview' ? 'PENDING_REVIEW' : 'PUBLISHED';

  const availableMockCategories = useMemo(() => {
    return Array.from(new Set(adminMocks.map(m => m.category).filter(Boolean))).sort();
  }, [adminMocks]);

  const displayedCatalogMocks = useMemo(() => {
    return adminMocks.filter(m => {
      if (activeTab === 'pendingReview' && m.status !== 'PENDING_REVIEW') return false;
      if (activeTab === 'published' && m.status !== 'PUBLISHED') return false;
      if (mockTypeFilter !== 'ALL' && m.mockType !== mockTypeFilter) return false;
      if (mockCategoryFilter !== 'ALL' && m.category !== mockCategoryFilter) return false;
      if (mockSearch.trim()) {
        const s = mockSearch.toLowerCase();
        const hay = `${m.title || ''} ${m.category || ''} ${m.shift || ''} ${m.examDate || ''}`.toLowerCase();
        return hay.includes(s);
      }
      return true;
    });
  }, [adminMocks, activeTab, mockTypeFilter, mockCategoryFilter, mockSearch]);

  const toggleSelectMock = (id) => {
    setSelectedMockIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAllDisplayed = () => {
    const visibleIds = displayedCatalogMocks.map(m => m.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedMockIds.includes(id));
    if (allSelected) {
      setSelectedMockIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedMockIds(Array.from(new Set([...selectedMockIds, ...visibleIds])));
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', paddingBottom: 60 }}>
      {/* Top Banner Header */}
      <div style={{ background: '#ffffff', borderBottom: '1px solid var(--border-subtle)', padding: '24px 0' }}>
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: 'linear-gradient(135deg, #4f46e5 0%, #0284c7 100%)',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow: '0 4px 14px rgba(79, 70, 229, 0.25)',
                  color: '#ffffff'
                }}
              >
                <BookOpen size={24} />
              </div>
              <div>
                <h1 style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--text-main)', margin: 0, fontFamily: 'Outfit' }}>
                  Mock Test Ingestion &amp; Security Verification Hub
                </h1>
                <p style={{ fontSize: '0.84rem', color: '#64748b', margin: '3px 0 0 0' }}>
                  Upload PYP / Practice PDFs, review every question &amp; answer key in Verification Queue, then approve to publish live.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {mockCounts.pending > 0 && (
                <button
                  onClick={() => setActiveTab('pendingReview')}
                  className="btn btn-soft btn-sm"
                  style={{
                    background: 'rgba(245, 158, 11, 0.12)',
                    borderColor: '#f59e0b',
                    color: '#b45309',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <ShieldCheck size={16} />
                  <span>{mockCounts.pending} Awaiting Verification</span>
                </button>
              )}

              <button
                onClick={() => setActiveTab('pyp')}
                className="btn btn-primary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}
              >
                <UploadCloud size={16} />
                <span>Upload PYP Paper</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div style={{ display: 'flex', gap: 8, marginTop: 22, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 12, flexWrap: 'wrap' }}>
            <button
              onClick={() => setActiveTab('pyp')}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: activeTab === 'pyp' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'pyp' ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <FileCheck size={15} />
              <span>📄 Previous Year Paper (PYP)</span>
            </button>

            <button
              onClick={() => setActiveTab('practice')}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: activeTab === 'practice' ? '#0284c7' : '#f1f5f9',
                color: activeTab === 'practice' ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <Zap size={15} />
              <span>📚 Practice Paper (Question Bank)</span>
            </button>

            <button
              onClick={() => {
                setSelectedMockIds([]);
                setActiveTab('pendingReview');
              }}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: mockCounts.pending > 0 && activeTab !== 'pendingReview' ? '1.5px solid #f59e0b' : 'none',
                background: activeTab === 'pendingReview' ? '#d97706' : (mockCounts.pending > 0 ? 'rgba(245, 158, 11, 0.12)' : '#f1f5f9'),
                color: activeTab === 'pendingReview' ? '#ffffff' : (mockCounts.pending > 0 ? '#b45309' : '#334155'),
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <ShieldCheck size={15} />
              <span>🛡️ Verify &amp; Approve ({mockCounts.pending})</span>
            </button>

            <button
              onClick={() => {
                setSelectedMockIds([]);
                setActiveTab('published');
              }}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: activeTab === 'published' ? '#059669' : '#f1f5f9',
                color: activeTab === 'published' ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <CheckCircle2 size={15} />
              <span>Published Live ({mockCounts.published})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('questionBank');
                loadQuestionBank();
              }}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: activeTab === 'questionBank' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'questionBank' ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <Database size={15} />
              <span>Question Bank ({bankStats?.totalQuestions || 0})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('patterns');
                loadExamPatterns();
              }}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                border: 'none',
                background: activeTab === 'patterns' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'patterns' ? '#ffffff' : '#334155',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <Layers size={15} />
              <span>Exam Patterns ({examPatterns.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="container" style={{ marginTop: 24 }}>
        {/* Global Notifications */}
        {msg.text && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 12,
              marginBottom: 20,
              fontSize: '0.88rem',
              fontWeight: 700,
              background: msg.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
              color: msg.type === 'error' ? '#dc2626' : '#059669',
              border: msg.type === 'error' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>{msg.text}</span>
            <button onClick={() => setMsg({ text: '', type: '' })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODE 1: PREVIOUS YEAR PAPER (PYP) AUTO-DETECT             */}
        {/* ========================================================= */}
        {activeTab === 'pyp' && (
          <div style={{ maxWidth: 840, margin: '0 auto' }}>
            <div className="clay-card" style={{ padding: 32, borderRadius: 18, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
              <div style={{ marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                  <div style={{ background: 'rgba(79, 70, 229, 0.1)', color: '#4f46e5', padding: '6px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 800 }}>
                    Mode 1: Authentic PYP Multi-Shift Ingestion
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={14} /> Staged in Verification Queue Before Public Release
                  </span>
                </div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: '4px 0', fontFamily: 'Outfit' }}>
                  Auto-Detect Exam, Year, Shifts &amp; Questions from PDF
                </h2>
                <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                  Upload a Previous Year Paper or multi-shift compilation PDF. All Full &amp; Sectional mocks will be created as <strong>Pending Verification</strong> drafts so you can inspect every question &amp; answer key before publishing to students.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 20 }}>
                <div>
                  <label style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 6 }}>
                    Exam Name Override (Creates new Exam card if missing)
                  </label>
                  <input
                    type="text"
                    list="pyp-exam-suggestions"
                    placeholder="e.g. DSSSB, SSC, Railways, Banking, CTET"
                    value={pypTargetExam}
                    onChange={(e) => setPypTargetExam(e.target.value)}
                    maxLength={60}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      background: '#ffffff'
                    }}
                  />
                  <datalist id="pyp-exam-suggestions">
                    <option value="DSSSB" />
                    <option value="SSC" />
                    <option value="RAILWAYS" />
                    <option value="BANKING" />
                    <option value="DRILLS" />
                  </datalist>
                </div>

                <div>
                  <label style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 6 }}>
                    Target Sub-Category Override (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ASO, TGT, SSC CGL (auto-detected if blank)"
                    value={pypTargetCategory}
                    onChange={(e) => setPypTargetCategory(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      background: '#ffffff'
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 26 }}>
                <label style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 8 }}>
                  Upload PYP Answer Key or Compilation PDF
                </label>

                <div
                  onClick={() => pypFileInputRef.current?.click()}
                  style={{
                    border: '2px dashed #818cf8',
                    borderRadius: 16,
                    padding: '40px 20px',
                    textAlign: 'center',
                    background: pypFile ? 'rgba(79, 70, 229, 0.04)' : '#fafafa',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    ref={pypFileInputRef}
                    type="file"
                    accept=".pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) setPypFile(e.target.files[0]);
                    }}
                  />

                  {pypFile ? (
                    <div>
                      <FileCheck size={44} color="#4f46e5" style={{ margin: '0 auto 10px' }} />
                      <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>{pypFile.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>
                        {(pypFile.size / 1024 / 1024).toFixed(2)} MB • Ready for Multi-Shift Detection
                      </div>
                      <span style={{ display: 'inline-block', marginTop: 10, fontSize: '0.76rem', color: '#4f46e5', fontWeight: 700 }}>
                        Click to choose a different PDF
                      </span>
                    </div>
                  ) : (
                    <div>
                      <UploadCloud size={44} color="#818cf8" style={{ margin: '0 auto 10px' }} />
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: '#334155' }}>
                        Drag &amp; drop authentic PYP PDF here, or click to browse
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 4 }}>
                        Supports TCS iON response keys and multi-shift compilations (SSC CGL, CHSL, MTS, DSSSB, etc.)
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={handleScanPypPdf}
                  disabled={isProcessing || !pypFile}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 28px',
                    borderRadius: 12,
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: isProcessing || !pypFile ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Sparkles size={18} />
                  <span>Scan &amp; Auto-Detect Shifts from PYP PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODE 2: PRACTICE PAPER (QUESTION BANK ENGINE)             */}
        {/* ========================================================= */}
        {activeTab === 'practice' && (
          <div style={{ maxWidth: 840, margin: '0 auto' }}>
            <div className="clay-card" style={{ padding: 32, borderRadius: 18, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
              <div style={{ marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
                  <div style={{ background: 'rgba(2, 132, 199, 0.1)', color: '#0284c7', padding: '6px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 800 }}>
                    Mode 2: Practice Paper &amp; Question Bank Builder
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={14} /> Verified Before Publishing to Exam Category
                  </span>
                </div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: '4px 0', fontFamily: 'Outfit' }}>
                  Stage Practice Papers &amp; Generate Category Mocks
                </h2>
                <p style={{ fontSize: '0.84rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
                  Upload practice PDFs with variable questions across one or more subjects. Generated Full &amp; Sectional mocks enter <strong>Pending Verification</strong> so you can review every question before making them live in the chosen exam category.
                </p>
              </div>

              {/* Step 1: Select Main Exam Pattern */}
              <div style={{ marginBottom: 22 }}>
                <label style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 10 }}>
                  1. Select Main Exam Pattern
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                  <div
                    onClick={() => setPracticeMainExam('SSC')}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      border: practiceMainExam === 'SSC' ? '2px solid #4f46e5' : '1px solid var(--border-medium)',
                      background: practiceMainExam === 'SSC' ? 'rgba(79, 70, 229, 0.05)' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <strong style={{ fontSize: '0.96rem', color: practiceMainExam === 'SSC' ? '#4f46e5' : 'var(--text-main)' }}>
                        Staff Selection Commission (SSC)
                      </strong>
                      {practiceMainExam === 'SSC' && <CheckCircle2 size={18} color="#4f46e5" />}
                    </div>
                    <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '4px 0 0 0' }}>
                      4 Sections • 25 Qs/section (100 Qs) • 15 Min Sectional Timer
                    </p>
                  </div>

                  <div
                    onClick={() => setPracticeMainExam('BANKING')}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      border: practiceMainExam === 'BANKING' ? '2px solid #0284c7' : '1px solid var(--border-medium)',
                      background: practiceMainExam === 'BANKING' ? 'rgba(2, 132, 199, 0.05)' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <strong style={{ fontSize: '0.96rem', color: practiceMainExam === 'BANKING' ? '#0284c7' : 'var(--text-main)' }}>
                        Banking (IBPS &amp; SBI)
                      </strong>
                      {practiceMainExam === 'BANKING' && <CheckCircle2 size={18} color="#0284c7" />}
                    </div>
                    <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '4px 0 0 0' }}>
                      3 Sections (35/35/30 Qs) • 20 Min Sectional Timer
                    </p>
                  </div>

                  <div
                    onClick={() => setPracticeMainExam('DSSSB')}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      border: practiceMainExam === 'DSSSB' ? '2px solid #7c3aed' : '1px solid var(--border-medium)',
                      background: practiceMainExam === 'DSSSB' ? 'rgba(124, 58, 237, 0.05)' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <strong style={{ fontSize: '0.96rem', color: practiceMainExam === 'DSSSB' ? '#7c3aed' : 'var(--text-main)' }}>
                        DSSSB Combined Exams
                      </strong>
                      {practiceMainExam === 'DSSSB' && <CheckCircle2 size={18} color="#7c3aed" />}
                    </div>
                    <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '4px 0 0 0' }}>
                      5 Sections • 40 Qs/section (200 Qs) • 2 Hours Collective
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 2: Select Target Exam Category */}
              <div style={{ marginBottom: 22 }}>
                <label style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 6 }}>
                  2. Target User Exam Category (Mocks publish here after Approval)
                </label>
                <select
                  value={practiceSubCategory}
                  onChange={(e) => setPracticeSubCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--border-medium)',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    background: '#ffffff'
                  }}
                >
                  {practiceCategoryOptions.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Custom Exam Category Name...</option>
                </select>

                {practiceSubCategory === '__CUSTOM__' && (
                  <input
                    type="text"
                    placeholder="Enter custom category name..."
                    value={practiceCustomCategory}
                    onChange={(e) => setPracticeCustomCategory(e.target.value)}
                    style={{
                      width: '100%',
                      marginTop: 8,
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      fontSize: '0.86rem',
                      fontWeight: 600
                    }}
                  />
                )}
              </div>

              {/* PDF Dropzone */}
              <div style={{ marginBottom: 26 }}>
                <label style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', display: 'block', marginBottom: 8 }}>
                  3. Upload Practice Questions PDF
                </label>

                <div
                  onClick={() => practiceFileInputRef.current?.click()}
                  style={{
                    border: '2px dashed #38bdf8',
                    borderRadius: 16,
                    padding: '40px 20px',
                    textAlign: 'center',
                    background: practiceFile ? 'rgba(2, 132, 199, 0.04)' : '#fafafa',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    ref={practiceFileInputRef}
                    type="file"
                    accept=".pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) setPracticeFile(e.target.files[0]);
                    }}
                  />

                  {practiceFile ? (
                    <div>
                      <FileCheck size={44} color="#0284c7" style={{ margin: '0 auto 10px' }} />
                      <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#0f172a' }}>{practiceFile.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>
                        {(practiceFile.size / 1024 / 1024).toFixed(2)} MB • Ready for Pattern Analysis
                      </div>
                      <span style={{ display: 'inline-block', marginTop: 10, fontSize: '0.76rem', color: '#0284c7', fontWeight: 700 }}>
                        Click to choose a different PDF
                      </span>
                    </div>
                  ) : (
                    <div>
                      <UploadCloud size={44} color="#38bdf8" style={{ margin: '0 auto 10px' }} />
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: '#334155' }}>
                        Drag &amp; drop practice paper PDF here, or click to browse
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 4 }}>
                        Can have 50, 100, or 1000s of questions across one or more sections.
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={handleAnalyzePracticePdf}
                  disabled={isProcessing || !practiceFile}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 28px',
                    borderRadius: 12,
                    fontSize: '0.94rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    borderColor: '#0284c7',
                    cursor: isProcessing || !practiceFile ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Zap size={18} />
                  <span>Analyze Practice Paper &amp; Check Pattern</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3 & 4: PENDING VERIFICATION & PUBLISHED CATALOG       */}
        {/* ========================================================= */}
        {(activeTab === 'pendingReview' || activeTab === 'published') && (
          <div>
            {/* Security Verification Callout Banner on Pending Tab */}
            {activeTab === 'pendingReview' && (
              <div
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(217, 119, 6, 0.04))',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  borderRadius: 14,
                  padding: '14px 20px',
                  marginBottom: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <ShieldCheck size={24} color="#d97706" />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.94rem', color: '#92400e' }}>
                      Security Hold: Unverified Mocks Hidden From Public Users
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#b45309' }}>
                      Click <strong>&quot;Review Questions&quot;</strong> on any test to inspect statements, verify/fix answer keys, or remove faulty questions before approving to go live.
                    </div>
                  </div>
                </div>

                {mockCounts.pending > 0 && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {selectedMockIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleBulkApproveMocks(false)}
                        disabled={isApprovingBulk}
                        className="btn btn-primary btn-sm"
                        style={{ background: '#059669', borderColor: '#059669', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <CheckCheck size={15} />
                        <span>Approve Selected ({selectedMockIds.length})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleBulkApproveMocks(true)}
                      disabled={isApprovingBulk}
                      className="btn btn-primary btn-sm"
                      style={{ background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', borderColor: '#059669', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      {isApprovingBulk ? <RefreshCw size={14} className="animate-spin" /> : <CheckCheck size={15} />}
                      <span>Approve All Pending ({mockCounts.pending})</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Search, Filter & Mass-Delete Controls */}
            <div
              className="clay-card"
              style={{
                marginBottom: 20,
                padding: '14px 20px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap'
              }}
            >
              <div style={{ position: 'relative', flex: 1, minWidth: 230 }}>
                <input
                  type="text"
                  placeholder="Search mocks by title, category, or shift..."
                  value={mockSearch}
                  onChange={(e) => setMockSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px 10px 38px',
                    borderRadius: 10,
                    border: '1px solid var(--border-medium)',
                    fontSize: '0.85rem'
                  }}
                />
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              </div>

              <select
                value={mockTypeFilter}
                onChange={(e) => setMockTypeFilter(e.target.value)}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 700, background: '#fff' }}
              >
                <option value="ALL">All Types</option>
                <option value="FULL">Full CBT Mocks</option>
                <option value="SECTIONAL">Sectional Drills</option>
              </select>

              <select
                value={mockCategoryFilter}
                onChange={(e) => setMockCategoryFilter(e.target.value)}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 700, background: '#fff', maxWidth: 230 }}
              >
                <option value="ALL">All Categories</option>
                {availableMockCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <button
                onClick={loadMocksData}
                className="btn btn-soft btn-sm"
                title="Refresh"
                style={{ padding: '10px 12px' }}
              >
                <RefreshCw size={15} />
              </button>

              {activeTab === 'pendingReview' && mockCounts.pending > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearMocksModal('PENDING_REVIEW')}
                  className="btn btn-soft btn-sm"
                  style={{
                    color: '#dc2626',
                    borderColor: '#fca5a5',
                    background: 'rgba(239, 68, 68, 0.05)',
                    fontWeight: 800,
                    padding: '9px 14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete All Pending</span>
                </button>
              )}

              {mockCounts.all > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearMocksModal(activeTab === 'published' ? 'PUBLISHED' : 'ALL')}
                  className="btn btn-soft btn-sm"
                  style={{
                    color: '#b91c1c',
                    borderColor: '#f87171',
                    background: 'rgba(239, 68, 68, 0.08)',
                    fontWeight: 800,
                    padding: '9px 14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <Trash2 size={14} />
                  <span>{activeTab === 'published' ? 'Delete All Published' : 'Delete All Mock Tests'}</span>
                </button>
              )}
            </div>

            {/* Mocks Table */}
            <div className="clay-card" style={{ padding: 0, borderRadius: 16, background: '#ffffff', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-medium)', color: '#475569', fontWeight: 800 }}>
                    {activeTab === 'pendingReview' && (
                      <th style={{ padding: '14px 12px 14px 18px', width: 36 }}>
                        <button
                          type="button"
                          onClick={toggleSelectAllDisplayed}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4f46e5', padding: 0, display: 'grid', placeItems: 'center' }}
                          title="Select / Deselect All"
                        >
                          {displayedCatalogMocks.length > 0 && displayedCatalogMocks.every(m => selectedMockIds.includes(m.id)) ? (
                            <CheckSquare size={17} />
                          ) : (
                            <Square size={17} color="#94a3b8" />
                          )}
                        </button>
                      </th>
                    )}
                    <th style={{ padding: '14px 16px' }}>Test Title &amp; Exam Category</th>
                    <th style={{ padding: '14px 14px' }}>Type &amp; Qs</th>
                    <th style={{ padding: '14px 14px' }}>Verification Health</th>
                    <th style={{ padding: '14px 18px', textAlign: 'right' }}>Review &amp; Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingMocks ? (
                    <tr>
                      <td colSpan={activeTab === 'pendingReview' ? 5 : 4} style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 10px' }} />
                        Loading mock tests...
                      </td>
                    </tr>
                  ) : displayedCatalogMocks.length === 0 ? (
                    <tr>
                      <td colSpan={activeTab === 'pendingReview' ? 5 : 4} style={{ padding: 50, textAlign: 'center', color: '#64748b' }}>
                        {activeTab === 'pendingReview'
                          ? 'No pending mocks waiting for verification. Upload a PYP or Practice PDF to create drafts!'
                          : 'No published live mocks match your filters.'}
                      </td>
                    </tr>
                  ) : (
                    displayedCatalogMocks.map((mock) => {
                      const isFull = mock.mockType === 'FULL';
                      const isPending = mock.status !== 'PUBLISHED';
                      const isChecked = selectedMockIds.includes(mock.id);
                      const isBusy = singleActionMockId === mock.id;

                      return (
                        <tr key={mock.id} style={{ borderBottom: '1px solid var(--border-subtle)', background: isChecked ? 'rgba(79, 70, 229, 0.03)' : 'transparent' }}>
                          {activeTab === 'pendingReview' && (
                            <td style={{ padding: '14px 12px 14px 18px' }}>
                              <button
                                type="button"
                                onClick={() => toggleSelectMock(mock.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'grid', placeItems: 'center' }}
                              >
                                {isChecked ? <CheckSquare size={17} color="#4f46e5" /> : <Square size={17} color="#94a3b8" />}
                              </button>
                            </td>
                          )}

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
                              {mock.title}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.75rem' }}>
                              <span style={{ color: '#0284c7', fontWeight: 700 }}>{mock.category}</span>
                              {mock.isPYQ && (
                                <span style={{ padding: '2px 6px', borderRadius: 4, background: 'rgba(217, 119, 6, 0.1)', color: '#d97706', fontWeight: 800 }}>
                                  PYQ {mock.examYear || ''} {mock.shift ? `• ${mock.shift}` : ''}
                                </span>
                              )}
                              {isPending ? (
                                <span style={{ padding: '2px 7px', borderRadius: 999, background: '#fef3c7', color: '#b45309', fontWeight: 800 }}>
                                  🛡️ Draft (Hidden)
                                </span>
                              ) : (
                                <span style={{ padding: '2px 7px', borderRadius: 999, background: '#d1fae5', color: '#065f46', fontWeight: 800 }}>
                                  ✓ Live in Category
                                </span>
                              )}
                            </div>
                          </td>

                          <td style={{ padding: '14px 14px' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 9px',
                                borderRadius: 6,
                                fontSize: '0.73rem',
                                fontWeight: 800,
                                background: isFull ? 'rgba(79, 70, 229, 0.1)' : 'rgba(2, 132, 199, 0.1)',
                                color: isFull ? '#4f46e5' : '#0284c7',
                                marginBottom: 4
                              }}
                            >
                              {isFull ? `Full (${mock.durationMinutes}m)` : `Sectional (${mock.durationMinutes}m)`}
                            </span>
                            <div style={{ fontSize: '0.76rem', color: '#334155', fontWeight: 700 }}>
                              {mock.totalQuestions} Qs • {mock.markingScheme ? `+${mock.markingScheme.correct} / ${mock.markingScheme.incorrect}` : '+1 / -0.25'}
                            </div>
                          </td>

                          <td style={{ padding: '14px 14px' }}>
                            {mock.flaggedCount > 0 ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '4px 10px',
                                  borderRadius: 999,
                                  fontSize: '0.74rem',
                                  fontWeight: 800,
                                  background: '#fef3c7',
                                  color: '#b45309'
                                }}
                              >
                                <AlertTriangle size={13} />
                                {mock.flaggedCount} Q(s) Flagged
                              </span>
                            ) : (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '4px 10px',
                                  borderRadius: 999,
                                  fontSize: '0.74rem',
                                  fontWeight: 800,
                                  background: '#ecfdf5',
                                  color: '#059669'
                                }}
                              >
                                <CheckCircle2 size={13} />
                                All Qs Clean
                              </span>
                            )}
                          </td>

                          <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                onClick={() => setReviewingMockId(mock.id)}
                                className="btn btn-soft btn-sm"
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '0.78rem',
                                  fontWeight: 800,
                                  color: '#4f46e5',
                                  borderColor: '#c7d2fe',
                                  background: 'rgba(79, 70, 229, 0.06)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5
                                }}
                              >
                                <Eye size={14} />
                                <span>Review Questions</span>
                              </button>

                              {isPending ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleApproveSingleMock(mock)}
                                  className="btn btn-primary btn-sm"
                                  style={{
                                    padding: '6px 12px',
                                    fontSize: '0.78rem',
                                    fontWeight: 800,
                                    background: '#059669',
                                    borderColor: '#059669',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5
                                  }}
                                >
                                  {isBusy ? <RefreshCw size={13} className="animate-spin" /> : <CheckCheck size={14} />}
                                  <span>Approve &amp; Publish</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleUnpublishSingleMock(mock)}
                                  className="btn btn-soft btn-sm"
                                  style={{ padding: '6px 10px', fontSize: '0.76rem', fontWeight: 700, color: '#d97706' }}
                                  title="Move back to Pending Verification"
                                >
                                  <PauseCircle size={14} />
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteSingleMock({ id: mock.id, title: mock.title })}
                                className="btn btn-soft btn-sm"
                                style={{ padding: '6px 9px', color: '#dc2626' }}
                                title="Delete Complete Mock"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: QUESTION BANK STUDIO                               */}
        {/* ========================================================= */}
        {activeTab === 'questionBank' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 20 }}>
              <div className="clay-card" style={{ padding: 18, background: '#ffffff', borderRadius: 14, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Total Staged Questions</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#4f46e5', fontFamily: 'Outfit' }}>
                  {bankStats?.totalQuestions || 0}
                </div>
              </div>
              <div className="clay-card" style={{ padding: 18, background: '#ffffff', borderRadius: 14, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Available for Tests</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#059669', fontFamily: 'Outfit' }}>
                  {bankQuestions.filter(q => !q.usedInMockIds || q.usedInMockIds.length === 0).length}
                </div>
              </div>
              <div className="clay-card" style={{ padding: 18, background: '#ffffff', borderRadius: 14, border: '1px solid var(--border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>Used in Mocks</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#0284c7', fontFamily: 'Outfit' }}>
                  {bankQuestions.filter(q => q.usedInMockIds && q.usedInMockIds.length > 0).length}
                </div>
              </div>
            </div>

            <div
              className="clay-card"
              style={{
                marginBottom: 20,
                padding: '14px 20px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap'
              }}
            >
              <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
                <input
                  type="text"
                  placeholder="Search questions by text or subject..."
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadQuestionBank(1)}
                  style={{
                    width: '100%',
                    padding: '10px 14px 10px 38px',
                    borderRadius: 10,
                    border: '1px solid var(--border-medium)',
                    fontSize: '0.86rem'
                  }}
                />
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => loadQuestionBank(1)}
                  className="btn btn-soft btn-sm"
                  style={{ fontWeight: 700 }}
                >
                  Search
                </button>

                <button
                  type="button"
                  onClick={() => setShowClearBankModal(true)}
                  className="btn btn-soft"
                  style={{
                    padding: '10px 18px',
                    borderRadius: 10,
                    color: '#dc2626',
                    borderColor: '#fca5a5',
                    background: 'rgba(239, 68, 68, 0.05)',
                    fontWeight: 800,
                    fontSize: '0.86rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={16} />
                  <span>Clear Entire Question Bank</span>
                </button>
              </div>
            </div>

            <div className="clay-card" style={{ padding: 0, borderRadius: 16, background: '#ffffff', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-medium)', color: '#475569', fontWeight: 800 }}>
                    <th style={{ padding: '14px 18px', width: '50%' }}>Question Content</th>
                    <th style={{ padding: '14px 18px' }}>Subject &amp; Category</th>
                    <th style={{ padding: '14px 18px' }}>Correct Key</th>
                    <th style={{ padding: '14px 18px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bankLoading ? (
                    <tr>
                      <td colSpan={4} style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 10px' }} />
                        Loading Question Bank data...
                      </td>
                    </tr>
                  ) : bankQuestions.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ padding: 50, textAlign: 'center', color: '#64748b' }}>
                        Question Bank is empty. Upload a practice paper to extract and hold leftover questions.
                      </td>
                    </tr>
                  ) : (
                    bankQuestions.map((q) => {
                      const isUsed = q.usedInMockIds && q.usedInMockIds.length > 0;
                      return (
                        <tr key={q.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ color: '#0f172a', fontWeight: 600, maxHeight: 60, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {q.questionText}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: 4 }}>ID: {q.id}</div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ fontWeight: 700, color: '#4f46e5' }}>{q.subject}</div>
                            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{q.category}</div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span style={{ padding: '3px 8px', borderRadius: 6, background: '#f1f5f9', fontWeight: 800, color: '#0f172a' }}>
                              Option {q.correctOptionIndex !== undefined ? String.fromCharCode(65 + q.correctOptionIndex) : q.correctAnswer}
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                background: isUsed ? 'rgba(2, 132, 199, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                                color: isUsed ? '#0284c7' : '#059669'
                              }}
                            >
                              {isUsed ? 'Used in Mock' : 'Available'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: EXAM PATTERNS & RULES                              */}
        {/* ========================================================= */}
        {activeTab === 'patterns' && (
          <div style={{ display: 'grid', gap: 18 }}>
            {/* Header Toolbar */}
            <div
              className="clay-card"
              style={{
                padding: '16px 20px',
                borderRadius: 14,
                background: '#ffffff',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12
              }}
            >
              <div>
                <h2 style={{ margin: '0 0 2px', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                  Manage Exam Patterns ({examPatterns.length})
                </h2>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  Configure both Full-Length and Sectional rules per exam. Updates sync to exam cards and mock details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingPattern(null);
                  setShowPatternModal(true);
                }}
                className="btn btn-primary"
                style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Plus size={16} />
                <span>Add New Exam Pattern</span>
              </button>
            </div>

            {examPatterns.length === 0 ? (
              <div
                className="clay-card"
                style={{
                  padding: '44px 20px',
                  textAlign: 'center',
                  background: '#ffffff',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 16
                }}
              >
                <h3 style={{ margin: '0 0 8px', color: '#0f172a' }}>No Exam Patterns Configured</h3>
                <p style={{ margin: '0 0 16px', fontSize: '0.86rem', color: '#64748b' }}>
                  Create an exam pattern to define Full-Length and Sectional mock test structures.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPattern(null);
                    setShowPatternModal(true);
                  }}
                  className="btn btn-primary btn-sm"
                  style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Plus size={15} /> Add New Exam Pattern
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
                {examPatterns.map((pat) => {
                  const isSectionalTimer = pat.timerType === 'SECTIONAL' || pat.rules?.sectionalTimer;
                  const sp = pat.sectionalPattern || {};
                  const secDur = sp.durationMinutes || pat.rules?.sectionalDurationMinutes || 20;
                  const secQs = sp.questionsPerTest || pat.sections?.[0]?.questionCount || 25;
                  const secSubs = sp.subsections || pat.rules?.subsectionsPerSubject || 1;
                  const secCorrect = sp.correctMarks ?? pat.correctMarks ?? 1;
                  const secNeg = sp.negativeMarking ?? pat.negativeMarking ?? 0.25;

                  return (
                    <div
                      key={pat.id}
                      className="clay-card"
                      style={{
                        padding: 22,
                        borderRadius: 16,
                        background: '#ffffff',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: 6,
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              background:
                                pat.examType === 'SSC'
                                  ? 'rgba(79, 70, 229, 0.1)'
                                  : pat.examType === 'BANKING'
                                  ? 'rgba(2, 132, 199, 0.1)'
                                  : 'rgba(124, 58, 237, 0.1)',
                              color:
                                pat.examType === 'SSC'
                                  ? '#4f46e5'
                                  : pat.examType === 'BANKING'
                                  ? '#0284c7'
                                  : '#7c3aed'
                            }}
                          >
                            {pat.examType} Official Pattern
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPattern(pat);
                                setShowPatternModal(true);
                              }}
                              title="Edit Exam Pattern"
                              aria-label={`Edit ${pat.name}`}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                background: '#f8fafc',
                                color: '#334155',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                cursor: 'pointer'
                              }}
                            >
                              <Edit3 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePattern({ id: pat.id, name: pat.name })}
                              title="Delete Exam Pattern"
                              aria-label={`Delete ${pat.name}`}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 6,
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#dc2626',
                                fontSize: '0.74rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                cursor: 'pointer'
                              }}
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </div>

                        <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: '0 0 10px 0' }}>
                          {pat.name}
                        </h3>

                        {/* Full-Length Summary */}
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: 'rgba(79, 70, 229, 0.05)',
                            border: '1px solid rgba(79, 70, 229, 0.16)',
                            marginBottom: 8,
                            fontSize: '0.76rem',
                            color: '#334155'
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#4f46e5', marginBottom: 4 }}>
                            Full-Length • {isSectionalTimer ? `Sectional Timer (${pat.rules?.sectionalDurationMinutes || 15}m)` : `Collective (${pat.durationMinutes}m)`}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                            <span><strong>Qs:</strong> {pat.totalQuestions}</span>
                            <span><strong>Marks:</strong> {pat.totalMarks}</span>
                            <span><strong>Marking:</strong> +{pat.correctMarks || 1} / -{pat.negativeMarking}</span>
                            <span><strong>Switch:</strong> {pat.rules?.noSectionSwitch !== false ? 'Locked' : 'Free'}</span>
                          </div>
                        </div>

                        {/* Sectional Summary */}
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: 'rgba(2, 132, 199, 0.05)',
                            border: '1px solid rgba(2, 132, 199, 0.18)',
                            marginBottom: 12,
                            fontSize: '0.76rem',
                            color: '#334155'
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#0284c7', marginBottom: 4 }}>
                            Sectional • {sp.timerType === 'SECTIONAL' ? 'Timed Parts' : 'Collective'} ({secDur}m)
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                            <span><strong>Qs/Test:</strong> {secQs}</span>
                            <span><strong>Parts:</strong> {secSubs}</span>
                            <span><strong>Marking:</strong> +{secCorrect} / -{secNeg}</span>
                            <span><strong>Switch:</strong> {sp.noSectionSwitch !== false ? 'Locked' : 'Free'}</span>
                          </div>
                        </div>

                        {Array.isArray(pat.targetCategories) && pat.targetCategories.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
                            {pat.targetCategories.slice(0, 3).map((cat) => (
                              <span
                                key={cat}
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: '#f1f5f9',
                                  color: '#475569'
                                }}
                              >
                                {cat}
                              </span>
                            ))}
                            {pat.targetCategories.length > 3 && (
                              <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, alignSelf: 'center' }}>
                                +{pat.targetCategories.length - 3} more
                              </span>
                            )}
                          </div>
                        )}

                        <div style={{ fontSize: '0.78rem', color: '#0f172a', fontWeight: 700, marginBottom: 6 }}>
                          Sections Taxonomy:
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {pat.sections?.map((sec, idx) => (
                            <div
                              key={idx}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.76rem',
                                color: '#64748b',
                                background: '#f8fafc',
                                padding: '5px 8px',
                                borderRadius: 6
                              }}
                            >
                              <span>{sec.name}</span>
                              <strong>
                                {sec.questionCount} Qs {sec.durationMinutes ? `(${sec.durationMinutes}m)` : ''}{sec.subsections > 1 ? ` • ${sec.subsections} parts` : ''}
                              </strong>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.74rem', color: pat.rules?.noSectionSwitch !== false ? '#059669' : '#0284c7', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Lock size={12} /> {pat.rules?.noSectionSwitch !== false ? 'Strict Sequential (No Switch)' : 'Section Switch Allowed'}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>ID: {pat.id}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* FULL-PAGE ANIMATED SCANNER & PROGRESS LOADER OVERLAY      */}
      {/* ========================================================= */}
      {isProcessing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.78)',
            backdropFilter: 'blur(8px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            className="clay-card"
            style={{
              padding: '40px 32px',
              borderRadius: 24,
              background: '#ffffff',
              maxWidth: 500,
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #4f46e5 0%, #0284c7 100%)',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 20px',
                color: '#ffffff',
                boxShadow: '0 10px 25px rgba(79, 70, 229, 0.4)'
              }}
            >
              <RefreshCw size={32} className="animate-spin" />
            </div>

            <h3 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0f172a', margin: '0 0 10px 0', fontFamily: 'Outfit' }}>
              {processingTitle}
            </h3>

            <p style={{ fontSize: '0.9rem', color: '#4f46e5', fontWeight: 800, margin: '0 0 14px 0' }}>
              {processingStatus || 'Scanning and analyzing PDF content...'}
            </p>

            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0, lineHeight: 1.5 }}>
              Please keep this tab open while our digitizer extracts questions, options, and official answer keys.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODE 1: PYP AUTO-DETECT CONFIRMATION MODAL POPUP          */}
      {/* ========================================================= */}
      {showPypConfirmModal && pypResult && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            className="clay-card"
            style={{
              padding: '30px',
              borderRadius: 20,
              background: '#ffffff',
              maxWidth: 760,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={24} color="#4f46e5" />
                <div>
                  <h2 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#0f172a', margin: 0, fontFamily: 'Outfit' }}>
                    Create PYP Drafts for Admin Verification
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '2px 0 0 0' }}>
                    Mocks are staged privately in Verification Queue so you can review every question before users see them.
                  </p>
                </div>
              </div>

              <button type="button" onClick={handleDiscardPyp} disabled={isSavingPypDrafts} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', padding: '16px 18px', borderRadius: 12, marginBottom: 18, border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a' }}>
                  Detected Exam Shifts in PDF ({pypResult.isMultiShift ? pypResult.totalShifts : 1})
                </span>
                <span style={{ fontSize: '0.74rem', background: 'rgba(245, 158, 11, 0.14)', color: '#b45309', padding: '3px 8px', borderRadius: 6, fontWeight: 800 }}>
                  🛡️ Pending Admin Review
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {pypResult.isMultiShift && pypResult.shifts ? (
                  pypResult.shifts.map((s, idx) => (
                    <div key={idx} style={{ background: '#ffffff', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.86rem' }}>{s.examName} ({s.shift})</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>📅 Held On: <strong>{s.examDate}</strong> • Category: <strong>{s.category}</strong></div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#059669' }}>{s.totalQuestions} Questions</span>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{s.sections?.length || 4} Sections</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ background: '#ffffff', padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem' }}>{pypResult.parsed?.examName || 'Previous Year Paper'} ({pypResult.parsed?.shift || 'Shift 1'})</div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>📅 Date: <strong>{pypResult.parsed?.examDate || 'Authentic'}</strong></div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 800, color: '#059669' }}>{pypResult.parsed?.totalQuestions || 0} Questions</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div style={{ background: 'rgba(79, 70, 229, 0.06)', border: '1px solid rgba(79, 70, 229, 0.2)', padding: '16px 18px', borderRadius: 14, marginBottom: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b' }}>Full-Length CBT Drafts</div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 900, color: '#4f46e5' }}>{pypResult.preview?.generatedFullMocksCount ?? (pypResult.stagedMocks?.fullMocks?.length || 0)} Tests</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b' }}>Sectional Drill Drafts</div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 900, color: '#0284c7' }}>{pypResult.preview?.generatedSectionalMocksCount ?? (pypResult.stagedMocks?.sectionalMocks?.length || 0)} Drills</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#64748b' }}>Total to Verify</div>
                  <div style={{ fontSize: '1.7rem', fontWeight: 900, color: '#d97706' }}>{pypResult.preview?.generatedMocksCount || 1} Tests</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <button type="button" onClick={handleDiscardPyp} disabled={isSavingPypDrafts} className="btn btn-soft" style={{ color: '#dc2626', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Trash2 size={15} />
                <span>Cancel &amp; Discard</span>
              </button>

              <button
                type="button"
                onClick={handleSavePypToPending}
                disabled={isSavingPypDrafts}
                className="btn btn-primary"
                style={{
                  padding: '11px 26px',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'linear-gradient(135deg, #4f46e5 0%, #0284c7 100%)'
                }}
              >
                {isSavingPypDrafts ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Saving Drafts...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    <span>Save Drafts &amp; Open Verification Queue</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODE 2: PRACTICE PAPER QUESTION BANK CONFIRMATION MODAL   */}
      {/* ========================================================= */}
      {showPracticeConfirmModal && practiceResult && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            className="clay-card"
            style={{
              padding: '30px',
              borderRadius: 20,
              background: '#ffffff',
              maxWidth: 740,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Database size={24} color="#0284c7" />
                <div>
                  <h2 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#0f172a', margin: 0, fontFamily: 'Outfit' }}>
                    Generate Practice Drafts for Verification
                  </h2>
                  <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '2px 0 0 0' }}>
                    Generated mocks stay hidden in Verification Queue until you verify each question &amp; answer.
                  </p>
                </div>
              </div>

              <button type="button" onClick={handleDiscardPracticeBatch} disabled={isConfirmingPracticeGen || isDiscardingPractice} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', padding: '14px 18px', borderRadius: 12, marginBottom: 18, border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, fontSize: '0.84rem' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.74rem' }}>Target Pattern</span>
                  <strong style={{ color: '#0f172a' }}>{practiceResult.pattern?.name}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.74rem' }}>Target User Category</span>
                  <strong style={{ color: '#0284c7' }}>{practiceResult.subCategories?.join(', ')}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.74rem' }}>Uploaded Questions</span>
                  <strong style={{ color: '#059669' }}>+{practiceResult.totalQuestionsExtracted} Questions</strong>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>
                Section Taxonomy &amp; Question Bank Balance
              </div>
              <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 10, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', color: '#475569', fontWeight: 800, textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px' }}>Pattern Section</th>
                      <th style={{ padding: '8px 12px' }}>This Upload</th>
                      <th style={{ padding: '8px 12px' }}>Total In Bank</th>
                      <th style={{ padding: '8px 12px' }}>Required / Mock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {practiceResult.sectionsAnalysis?.map((sec, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 700, color: '#0f172a' }}>{sec.sectionName}</td>
                        <td style={{ padding: '8px 12px', color: '#059669', fontWeight: 800 }}>+{sec.addedInThisBatch} Qs</td>
                        <td style={{ padding: '8px 12px', fontWeight: 700 }}>{sec.availableInBank} Qs</td>
                        <td style={{ padding: '8px 12px', color: '#64748b' }}>{sec.requiredPerMock} Qs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div
              style={{
                background: practiceResult.mockCapability?.isFullMockReady ? 'rgba(16, 185, 129, 0.08)' : 'rgba(2, 132, 199, 0.08)',
                border: practiceResult.mockCapability?.isFullMockReady ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(2, 132, 199, 0.3)',
                padding: '16px 18px',
                borderRadius: 14,
                marginBottom: 20
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>Full Mocks Ready</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: practiceResult.mockCapability?.isFullMockReady ? '#059669' : '#94a3b8' }}>
                    {practiceResult.mockCapability?.possibleFullMocks} Tests
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>Sectional Drills Ready</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0284c7' }}>
                    {practiceResult.mockCapability?.possibleSectionalMocks} Drills
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748b' }}>Held In Bank (Leftover)</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#d97706' }}>
                    {practiceResult.mockCapability?.leftoverQuestionsCount} Qs
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#334155', margin: '12px 0 0 0', textAlign: 'center', fontWeight: 600 }}>
                {practiceResult.mockCapability?.note}
              </p>
            </div>

            <div style={{ marginBottom: 24, padding: '14px 16px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f172a', marginBottom: 8 }}>Select Drafts to Generate for Review:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={optPracticeFull}
                    disabled={!practiceResult.mockCapability?.isFullMockReady}
                    onChange={(e) => setOptPracticeFull(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: '#4f46e5' }}
                  />
                  <span>Generate Full Mock Tests ({practiceResult.mockCapability?.possibleFullMocks} available)</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={optPracticeSectional}
                    disabled={practiceResult.mockCapability?.possibleSectionalMocks === 0}
                    onChange={(e) => setOptPracticeSectional(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: '#0284c7' }}
                  />
                  <span>Generate Sectional Mock Drills ({practiceResult.mockCapability?.possibleSectionalMocks} available)</span>
                </label>
              </div>

              <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Info size={14} color="#0284c7" />
                <span>Used questions leave the Question Bank cleanly; unused questions stay banked. Created drafts require Admin Approval before becoming public.</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <button type="button" onClick={handleDiscardPracticeBatch} disabled={isConfirmingPracticeGen || isDiscardingPractice} className="btn btn-soft" style={{ color: '#dc2626', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {isDiscardingPractice ? <RefreshCw size={15} className="animate-spin" /> : <Trash2 size={15} />}
                <span>Cancel &amp; Purge Staged</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmPracticeGeneration}
                disabled={isConfirmingPracticeGen || isDiscardingPractice || (!optPracticeFull && !optPracticeSectional)}
                className="btn btn-primary"
                style={{
                  padding: '11px 26px',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  borderColor: '#0284c7'
                }}
              >
                {isConfirmingPracticeGen ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Generating Drafts...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    <span>Generate Drafts &amp; Open Verification</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DELETE SINGLE COMPLETE MOCK CONFIRMATION MODAL            */}
      {/* ========================================================= */}
      {confirmDeleteSingleMock && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div className="clay-card" style={{ padding: 28, borderRadius: 20, background: '#ffffff', maxWidth: 460, width: '100%', textAlign: 'center' }}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
              <AlertTriangle size={26} />
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#0f172a', margin: '0 0 8px 0', fontFamily: 'Outfit' }}>
              Delete Complete Mock Test?
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0 0 20px 0', lineHeight: 1.5 }}>
              Permanently delete <strong>&quot;{confirmDeleteSingleMock.title}&quot;</strong> and all its questions? This cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button type="button" onClick={() => setConfirmDeleteSingleMock(null)} className="btn btn-soft" style={{ fontWeight: 700 }}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSingleMock}
                disabled={singleActionMockId === confirmDeleteSingleMock.id}
                className="btn btn-primary"
                style={{ background: '#dc2626', borderColor: '#dc2626', fontWeight: 800 }}
              >
                {singleActionMockId === confirmDeleteSingleMock.id ? 'Deleting...' : 'Yes, Delete Mock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DELETE ALL / PENDING / PUBLISHED MOCKS MODAL              */}
      {/* ========================================================= */}
      {showClearMocksModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div className="clay-card" style={{ padding: 30, borderRadius: 20, background: '#ffffff', maxWidth: 490, width: '100%', textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
              <AlertTriangle size={28} />
            </div>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: '0 0 8px 0', fontFamily: 'Outfit' }}>
              {showClearMocksModal === 'PENDING_REVIEW'
                ? 'Delete All Pending Mock Tests?'
                : showClearMocksModal === 'PUBLISHED'
                ? 'Delete All Published Mock Tests?'
                : 'Delete ALL Mock Tests in Database?'}
            </h3>

            <p style={{ fontSize: '0.86rem', color: '#64748b', margin: '0 0 18px 0', lineHeight: 1.5 }}>
              {showClearMocksModal === 'PENDING_REVIEW'
                ? `This will permanently delete all ${mockCounts.pending} unverified mock test(s) awaiting review. Live published tests will remain untouched.`
                : showClearMocksModal === 'PUBLISHED'
                ? `This will permanently delete all ${mockCounts.published} published mock test(s) and their attempt histories.`
                : `This will permanently delete ALL ${mockCounts.all} mock tests (both pending and published) from the platform.`}
            </p>

            {/* Quick scope switcher */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
              {[
                { key: 'PENDING_REVIEW', label: `Pending (${mockCounts.pending})` },
                { key: 'PUBLISHED', label: `Published (${mockCounts.published})` },
                { key: 'ALL', label: `Entire Catalog (${mockCounts.all})` }
              ].map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setShowClearMocksModal(opt.key)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: showClearMocksModal === opt.key ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
                    background: showClearMocksModal === opt.key ? 'rgba(220, 38, 38, 0.08)' : '#fff',
                    color: showClearMocksModal === opt.key ? '#dc2626' : '#475569',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button type="button" onClick={() => setShowClearMocksModal(null)} disabled={isClearingMocks} className="btn btn-soft" style={{ fontWeight: 700 }}>
                Cancel
              </button>

              <button
                type="button"
                onClick={handleClearMocksScope}
                disabled={isClearingMocks}
                className="btn btn-primary"
                style={{ background: '#dc2626', borderColor: '#dc2626', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {isClearingMocks ? <RefreshCw size={15} className="animate-spin" /> : <Trash2 size={16} />}
                <span>{isClearingMocks ? 'Deleting...' : 'Confirm Delete Mocks'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CLEAR ENTIRE QUESTION BANK CONFIRMATION MODAL             */}
      {/* ========================================================= */}
      {showClearBankModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div className="clay-card" style={{ padding: 30, borderRadius: 20, background: '#ffffff', maxWidth: 480, width: '100%', textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', display: 'grid', placeItems: 'center', margin: '0 auto 16px' }}>
              <AlertTriangle size={28} />
            </div>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: '0 0 8px 0', fontFamily: 'Outfit' }}>
              Clear Entire Question Bank?
            </h3>

            <p style={{ fontSize: '0.86rem', color: '#64748b', margin: '0 0 20px 0', lineHeight: 1.5 }}>
              Permanently delete all questions stored in the Question Bank? Existing pending and published mock tests will NOT be affected.
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              <button type="button" onClick={() => setShowClearBankModal(false)} disabled={isClearingBank} className="btn btn-soft" style={{ fontWeight: 700 }}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearEntireQuestionBank}
                disabled={isClearingBank}
                className="btn btn-primary"
                style={{ background: '#dc2626', borderColor: '#dc2626', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {isClearingBank ? <RefreshCw size={15} className="animate-spin" /> : <Trash2 size={16} />}
                <span>{isClearingBank ? 'Clearing...' : 'Yes, Clear Question Bank'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* QUESTION-BY-QUESTION REVIEW & VERIFICATION MODAL          */}
      {/* ========================================================= */}
      {reviewingMockId && (
        <MockReviewModal
          mockId={reviewingMockId}
          onClose={() => setReviewingMockId(null)}
          onMockUpdated={(toastMsg) => {
            if (typeof toastMsg === 'string' && toastMsg) {
              setMsg({ text: toastMsg, type: 'success' });
            }
            loadMocksData();
          }}
          onMockDeleted={(_, title) => {
            setMsg({ text: `🗑️ Deleted complete mock test "${title}".`, type: 'success' });
            loadMocksData();
          }}
        />
      )}

      {/* ========================================================= */}
      {/* ADD / EDIT EXAM PATTERN MODAL                             */}
      {/* ========================================================= */}
      {showPatternModal && (
        <ExamPatternModal
          initialPattern={editingPattern}
          onClose={() => {
            setShowPatternModal(false);
            setEditingPattern(null);
          }}
          onSave={handleSaveExamPattern}
        />
      )}

      {/* ========================================================= */}
      {/* CONFIRM DELETE EXAM PATTERN MODAL                         */}
      {/* ========================================================= */}
      {confirmDeletePattern && (
        <div
          className="modal-overlay"
          onClick={() => !isDeletingPattern && setConfirmDeletePattern(null)}
          style={{ zIndex: 10000 }}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 460,
              background: '#ffffff',
              borderRadius: 16,
              padding: 24,
              border: '1px solid #fecaca'
            }}
          >
            <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem', fontWeight: 800, color: '#991b1b' }}>
              Delete Exam Pattern?
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '0.88rem', color: '#475569', lineHeight: 1.55 }}>
              Are you sure you want to permanently delete <strong>"{confirmDeletePattern.name}"</strong>? Existing mocks already created will not be deleted.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDeletePattern(null)}
                disabled={isDeletingPattern}
                className="btn btn-soft btn-sm"
                style={{ fontWeight: 700 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteExamPattern}
                disabled={isDeletingPattern}
                className="btn btn-primary btn-sm"
                style={{
                  background: '#dc2626',
                  borderColor: '#dc2626',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Trash2 size={14} />
                <span>{isDeletingPattern ? 'Deleting...' : 'Delete Pattern'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
