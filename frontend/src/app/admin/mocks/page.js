'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Database,
  Lock,
  ArrowRight,
  Trash2,
  RefreshCw,
  X,
  UploadCloud,
  FileText,
  PlayCircle,
  Clock,
  Sparkles,
  Check,
  CheckSquare,
  ChevronRight,
  ExternalLink,
  Layers,
  BookOpen,
  Filter,
  Edit3,
  HelpCircle,
  AlertTriangle,
  Cpu,
  FileCheck
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { fetchApi } from '../../../utils/api';
import { DSSSB_EXAM_CATEGORIES } from '../../../utils/categories';

export default function AdminMockHandlePage() {
  const router = useRouter();
  const { user, isAdmin, token, loading: authLoading } = useAuth();
  const fileInputRef = useRef(null);

  // Tab State: 'published' | 'questionBank' | 'generator' | 'ingest'
  const [activeTab, setActiveTab] = useState('published');

  // Core Catalog Mocks States
  const [mocks, setMocks] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loadingMocks, setLoadingMocks] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });

  // Mocks Filters & Search
  const [mockSearch, setMockSearch] = useState('');
  const [mockTypeFilter, setMockTypeFilter] = useState('ALL');

  // AI Question Bank States
  const [bankQuestions, setBankQuestions] = useState([]);
  const [bankStats, setBankStats] = useState(null);
  const [bankPagination, setBankPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 1 });
  const [bankLoading, setBankLoading] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [bankSubjectFilter, setBankSubjectFilter] = useState('ALL');
  const [bankStatusFilter, setBankStatusFilter] = useState('ALL');
  const [editingQuestion, setEditingQuestion] = useState(null);

  // Exam Patterns & Generator States
  const [examPatterns, setExamPatterns] = useState([]);
  const [selectedPatternId, setSelectedPatternId] = useState('');
  const [targetCategory, setTargetCategory] = useState(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
  const [readinessData, setReadinessData] = useState(null);
  const [checkingReadiness, setCheckingReadiness] = useState(false);
  const [generatingTests, setGeneratingTests] = useState(false);
  const [genTestType, setGenTestType] = useState('FULL'); // 'FULL' | 'SECTIONAL'
  const [genSubject, setGenSubject] = useState('Arithmetical and Numerical Ability');
  const [genCount, setGenCount] = useState(1);
  const [genAllowReuse, setGenAllowReuse] = useState(false);
  const [genShift, setGenShift] = useState('Shift 1');
  const [genExamDate, setGenExamDate] = useState('29/09/2026');

  // PDF / DigiALM Ingest States
  const [pdfFile, setPdfFile] = useState(null);
  const [digiAlmUrl, setDigiAlmUrl] = useState('');
  const [ingestCategory, setIngestCategory] = useState(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
  const [parsingPdf, setParsingPdf] = useState(false);
  const [parsingUrl, setParsingUrl] = useState(false);
  const [parsedMockData, setParsedMockData] = useState(null);
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  const [previewSectionIndex, setPreviewSectionIndex] = useState(0);
  const [publishingMocks, setPublishingMocks] = useState(false);
  const [ingestingToBank, setIngestingToBank] = useState(false);

  // Overrides for Instant Direct Publish
  const [overrideExamName, setOverrideExamName] = useState('');
  const [overrideCategory, setOverrideCategory] = useState(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideShift, setOverrideShift] = useState('Shift 1');
  const [overrideShiftTiming, setOverrideShiftTiming] = useState('09:00 AM - 11:00 AM');

  // Load Initial Data
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
      return;
    }
    if (user && user.role === 'admin') {
      loadMocksData();
      loadExamPatterns();
      loadQuestionBank();
    }
  }, [user, authLoading, router]);

  // When pattern or category changes in Generator tab, re-check readiness
  useEffect(() => {
    if (selectedPatternId && activeTab === 'generator') {
      checkReadiness();
    }
  }, [selectedPatternId, targetCategory, activeTab]);

  const loadMocksData = async () => {
    setLoadingMocks(true);
    try {
      const [overviewData, mocksData] = await Promise.all([
        fetchApi('/admin/overview').catch(() => null),
        fetchApi('/mocks').catch(() => ({ mocks: [] }))
      ]);

      if (overviewData) setOverview(overviewData);
      if (mocksData && mocksData.mocks) setMocks(mocksData.mocks);
    } catch (err) {
      console.error('Failed to load admin mocks:', err);
      setMsg({ text: 'Failed to load mocks data: ' + err.message, type: 'error' });
    } finally {
      setLoadingMocks(false);
    }
  };

  const loadExamPatterns = async () => {
    try {
      const res = await fetchApi('/admin/exam-patterns');
      if (res && res.patterns) {
        setExamPatterns(res.patterns);
        if (res.patterns.length > 0 && !selectedPatternId) {
          const defaultPat = res.patterns.find(p => p.isDefault) || res.patterns[0];
          setSelectedPatternId(defaultPat.id);
        }
      }
    } catch (err) {
      console.error('Failed to load patterns:', err);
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
      if (bankSubjectFilter !== 'ALL') params.append('subject', bankSubjectFilter);
      if (bankStatusFilter !== 'ALL') params.append('answerStatus', bankStatusFilter);

      const res = await fetchApi(`/admin/question-bank?${params.toString()}`);
      if (res) {
        setBankQuestions(res.questions || []);
        setBankStats(res.stats || null);
        setBankPagination(res.pagination || { page: 1, limit: 30, total: 0, totalPages: 1 });
      }
    } catch (err) {
      console.error('Failed to load question bank:', err);
      setMsg({ text: 'Failed to load question bank: ' + err.message, type: 'error' });
    } finally {
      setBankLoading(false);
    }
  };

  const checkReadiness = async () => {
    if (!selectedPatternId) return;
    setCheckingReadiness(true);
    try {
      const res = await fetchApi('/admin/generate-tests/check-readiness', {
        method: 'POST',
        body: JSON.stringify({ patternId: selectedPatternId, category: targetCategory })
      });
      if (res && res.readiness) {
        setReadinessData(res.readiness);
      }
    } catch (err) {
      console.error('Check readiness error:', err);
    } finally {
      setCheckingReadiness(false);
    }
  };

  const handleGenerateTests = async () => {
    if (!selectedPatternId) return;
    setGeneratingTests(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/generate-tests', {
        method: 'POST',
        body: JSON.stringify({
          patternId: selectedPatternId,
          category: targetCategory,
          count: parseInt(genCount, 10) || 1,
          testType: genTestType,
          subject: genSubject,
          allowReuse: genAllowReuse,
          shift: genShift,
          examDate: genExamDate
        })
      });

      setMsg({
        text: `🎉 ${res.message || 'Mocks generated and published to catalog!'}`,
        type: 'success'
      });

      // Reload both mocks and question bank stats
      await Promise.all([loadMocksData(), loadQuestionBank(), checkReadiness()]);
      setActiveTab('published');
    } catch (err) {
      console.error('Test generation error:', err);
      setMsg({ text: 'Generation failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setGeneratingTests(false);
    }
  };

  const handleIngestToQuestionBank = async () => {
    if (!parsedMockData) return;
    setIngestingToBank(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/question-bank/ingest', {
        method: 'POST',
        body: JSON.stringify({
          parsedData: parsedMockData,
          category: ingestCategory
        })
      });

      setMsg({
        text: `🎉 ${res.message || 'Questions extracted and added to Question Bank!'}`,
        type: 'success'
      });

      setParsedMockData(null);
      setPdfFile(null);
      await loadQuestionBank();
      setActiveTab('questionBank');
    } catch (err) {
      console.error('Ingest to bank error:', err);
      setMsg({ text: 'Failed to ingest questions: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setIngestingToBank(false);
    }
  };

  const handleDirectPublish = async () => {
    if (!parsedMockData || !parsedMockData.questions || parsedMockData.questions.length === 0) {
      setMsg({ text: 'No parsed mock questions available to publish.', type: 'error' });
      return;
    }

    if (parsedMockData.redundancy?.isDuplicate && !allowOverwrite) {
      setMsg({
        text: `Cannot publish duplicate mock: ${parsedMockData.redundancy.reason} Please check the Overwrite option if you wish to update the existing mock.`,
        type: 'error'
      });
      return;
    }

    setPublishingMocks(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/mocks/publish-from-pdf', {
        method: 'POST',
        body: JSON.stringify({
          parsedData: parsedMockData,
          overrides: {
            examName: overrideExamName,
            category: overrideCategory,
            examDate: overrideDate,
            shift: overrideShift,
            shiftTiming: overrideShiftTiming,
            allowOverwrite
          }
        })
      });

      setMsg({
        text: `🎉 ${res.message || 'Mocks generated and published successfully!'}`,
        type: 'success'
      });

      setParsedMockData(null);
      setPdfFile(null);
      setAllowOverwrite(false);
      await loadMocksData();
      setActiveTab('published');
    } catch (err) {
      console.error('Publish mocks error:', err);
      setMsg({ text: 'Publishing failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setPublishingMocks(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPdfFile(file);
      setParsedMockData(null);
    }
  };

  const handleParsePdf = async () => {
    if (!pdfFile) return;
    setParsingPdf(true);
    setMsg({ text: '', type: '' });

    try {
      const formData = new FormData();
      formData.append('pdf', pdfFile);

      const res = await fetchApi('/admin/mocks/upload-pdf', {
        method: 'POST',
        body: formData
      });

      if (res && res.parsed) {
        const parsedWithRedundancy = {
          ...res.parsed,
          redundancy: res.redundancy
        };
        setParsedMockData(parsedWithRedundancy);
        setAllowOverwrite(false);
        setOverrideExamName(res.parsed.examName || 'DSSSB Assistant Section Officer (ASO)');
        setOverrideDate(res.parsed.examDate || new Date().toISOString().split('T')[0]);
        setOverrideShift(res.parsed.shift || 'Shift 1');
        setOverrideShiftTiming(res.parsed.shiftTiming || '09:00 AM - 11:00 AM');
        setPreviewSectionIndex(0);

        if (res.redundancy?.isDuplicate) {
          setMsg({
            text: `⚠️ Duplicate File / Pattern Detected: ${res.redundancy.reason}`,
            type: 'error'
          });
        } else {
          setMsg({
            text: `✅ File parsed successfully! Detected ${res.parsed.totalQuestions} questions across ${res.parsed.sections.length} sequential sections with green-tick verified answers.`,
            type: 'success'
          });
        }
      }
    } catch (err) {
      console.error('File parsing error:', err);
      setMsg({ text: 'Parsing failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setParsingPdf(false);
    }
  };

  const handleParseUrl = async () => {
    if (!digiAlmUrl || !digiAlmUrl.startsWith('http')) {
      setMsg({ text: 'Please enter a valid DigiALM Answer Key URL starting with http/https.', type: 'error' });
      return;
    }

    setParsingUrl(true);
    setMsg({ text: '', type: '' });

    try {
      const res = await fetchApi('/admin/mocks/parse-url', {
        method: 'POST',
        body: JSON.stringify({ url: digiAlmUrl.trim() })
      });

      if (res && res.parsed) {
        const parsedWithRedundancy = {
          ...res.parsed,
          redundancy: res.redundancy
        };
        setParsedMockData(parsedWithRedundancy);
        setAllowOverwrite(false);
        setOverrideExamName(res.parsed.examName || 'DSSSB Assistant Section Officer (ASO)');
        setOverrideDate(res.parsed.examDate || '29/09/2026');
        setOverrideShift(res.parsed.shift || 'Shift 1');
        setOverrideShiftTiming(res.parsed.shiftTiming || '09:00 AM - 11:00 AM');
        setPreviewSectionIndex(0);

        if (res.redundancy?.isDuplicate) {
          setMsg({
            text: `⚠️ Duplicate Paper / Pattern Detected: ${res.redundancy.reason}`,
            type: 'error'
          });
        } else {
          setMsg({
            text: `✅ DigiALM Answer Key fetched successfully! Detected ${res.parsed.totalQuestions} questions across ${res.parsed.sections.length} sequential sections with green-tick verified answers.`,
            type: 'success'
          });
        }
      }
    } catch (err) {
      console.error('DigiALM URL parse error:', err);
      setMsg({ text: 'DigiALM URL Parsing failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setParsingUrl(false);
    }
  };

  const handleDeleteMock = async (mockId, mockTitle) => {
    if (!confirm(`Are you sure you want to delete mock test "${mockTitle}"?\nIf this is a Full Mock, its corresponding sectional tests will also be removed.`)) {
      return;
    }

    setActionLoading(true);
    try {
      await fetchApi(`/admin/mocks/${mockId}`, { method: 'DELETE' });
      setMsg({ text: `Mock test "${mockTitle}" deleted successfully.`, type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Failed to delete mock: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleClearAllMocks = async () => {
    if (!confirm('⚠️ DANGER: This will delete ALL mock tests from the database!\nAre you sure you want to proceed?')) {
      return;
    }

    setActionLoading(true);
    try {
      await fetchApi('/admin/mocks/clear-all', { method: 'DELETE' });
      setMsg({ text: 'All mock tests have been removed from the database.', type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Failed to clear mock tests: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBankQuestion = async (qId) => {
    if (!confirm(`Are you sure you want to remove question ${qId} from the Question Bank?`)) return;
    try {
      await fetchApi(`/admin/question-bank/${qId}`, { method: 'DELETE' });
      setMsg({ text: 'Question removed from Question Bank.', type: 'success' });
      await loadQuestionBank(bankPagination.page);
    } catch (err) {
      setMsg({ text: 'Failed to delete question: ' + err.message, type: 'error' });
    }
  };

  const handleSaveQuestionEdit = async () => {
    if (!editingQuestion) return;
    try {
      await fetchApi(`/admin/question-bank/${editingQuestion.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          questionText: editingQuestion.questionText,
          answerStatus: editingQuestion.answerStatus,
          correctOptionIndex: editingQuestion.correctOptionIndex,
          subject: editingQuestion.subject,
          topic: editingQuestion.topic
        })
      });
      setMsg({ text: 'Question updated successfully.', type: 'success' });
      setEditingQuestion(null);
      await loadQuestionBank(bankPagination.page);
    } catch (err) {
      setMsg({ text: 'Failed to update question: ' + err.message, type: 'error' });
    }
  };

  // Check role authorization
  if (!authLoading && user && user.role !== 'admin') {
    return (
      <div className="container" style={{ padding: '80px 16px', minHeight: '75vh', display: 'flex', justifyContent: 'center' }}>
        <div className="clay-card" style={{ maxWidth: 500, padding: 40, textAlign: 'center', borderRadius: 20 }}>
          <Lock size={48} color="#ef4444" style={{ marginBottom: 16 }} />
          <h2 style={{ fontSize: '1.6rem', color: 'var(--text-main)', marginBottom: 10 }}>Access Denied</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>
            You do not have administrative privileges to manage mock tests.
          </p>
          <Link href="/dashboard" className="btn btn-primary">
            Return to Candidate Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // Filter mocks
  const filteredMocks = mocks.filter((m) => {
    if (mockTypeFilter !== 'ALL' && m.mockType !== mockTypeFilter) return false;
    if (mockSearch.trim()) {
      const q = mockSearch.toLowerCase();
      return (
        (m.title && m.title.toLowerCase().includes(q)) ||
        (m.category && m.category.toLowerCase().includes(q)) ||
        (m.shift && m.shift.toLowerCase().includes(q)) ||
        (m.examDate && m.examDate.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const fullMocksCount = mocks.filter((m) => m.mockType === 'FULL').length;
  const sectionalMocksCount = mocks.filter((m) => m.mockType === 'SECTIONAL').length;
  const metrics = overview?.metrics || {};

  return (
    <div style={{ minHeight: '85vh', background: 'var(--bg-main)', paddingBottom: 60 }}>
      {/* Top Breadcrumb & Hero */}
      <section
        style={{
          background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '32px 0 20px 0',
          position: 'relative'
        }}
      >
        <div className="container">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 20,
              marginBottom: 20
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'rgba(79, 70, 229, 0.08)',
                    border: '1px solid rgba(79, 70, 229, 0.25)',
                    color: 'var(--primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  <ShieldCheck size={13} color="var(--primary)" />
                  Admin Mock &amp; Question Engine
                </span>

                <span
                  style={{
                    fontSize: '0.72rem',
                    color: '#059669',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontWeight: 600
                  }}
                >
                  <Database size={12} /> MongoDB Active
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(1.6rem, 3.8vw, 2.2rem)',
                  fontWeight: 800,
                  fontFamily: 'Outfit',
                  color: 'var(--text-main)',
                  margin: '0 0 6px 0'
                }}
              >
                Mock Tests &amp; AI Question Bank
              </h1>

              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
                Centralized question bank, configurable exam pattern engine, non-overlapping multi-test generation, and live catalog control.
              </p>
            </div>

            {/* Top Action Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                onClick={() => setActiveTab('ingest')}
                className="btn btn-primary"
                style={{
                  background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                  boxShadow: '0 4px 14px rgba(79, 70, 229, 0.25)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <UploadCloud size={17} />
                <span>Ingest PDF / DigiALM URL</span>
              </button>

              <Link
                href="/admin"
                className="btn btn-soft"
                style={{
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <ShieldCheck size={15} color="#7c3aed" />
                <span>Admin Main Portal →</span>
              </Link>
            </div>
          </div>

          {/* Feedback message banner */}
          {msg.text && (
            <div
              style={{
                padding: '12px 18px',
                borderRadius: 12,
                marginBottom: 20,
                fontSize: '0.86rem',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: msg.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                border: msg.type === 'error' ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)',
                color: msg.type === 'error' ? '#dc2626' : '#059669',
                fontWeight: 600
              }}
            >
              {msg.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
              <span style={{ flex: 1 }}>{msg.text}</span>
              <button
                onClick={() => setMsg({ text: '', type: '' })}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0 }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Sub-Navigation Tabs */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 18,
              borderBottom: '1px solid var(--border-subtle)',
              paddingBottom: 12,
              overflowX: 'auto'
            }}
          >
            <button
              onClick={() => setActiveTab('published')}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'published' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'published' ? '#ffffff' : '#334155',
                boxShadow: activeTab === 'published' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <BookOpen size={16} />
              <span>Published Mocks ({mocks.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('questionBank');
                loadQuestionBank();
              }}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'questionBank' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'questionBank' ? '#ffffff' : '#334155',
                boxShadow: activeTab === 'questionBank' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <Database size={16} />
              <span>AI Question Bank ({bankStats?.totalQuestions || 0})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('generator');
                checkReadiness();
              }}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'generator' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'generator' ? '#ffffff' : '#334155',
                boxShadow: activeTab === 'generator' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <Cpu size={16} />
              <span>Pattern &amp; Test Generator</span>
            </button>

            <button
              onClick={() => setActiveTab('ingest')}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'ingest' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'ingest' ? '#ffffff' : '#334155',
                boxShadow: activeTab === 'ingest' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <UploadCloud size={16} />
              <span>Ingest PDF / URL</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Container Content */}
      <section style={{ padding: '28px 0' }}>
        <div className="container">
          {/* ========================================================= */}
          {/* TAB 1: PUBLISHED MOCKS CATALOG                            */}
          {/* ========================================================= */}
          {activeTab === 'published' && (
            <div>
              {/* Controls Bar */}
              <div
                className="clay-card"
                style={{
                  padding: '16px 20px',
                  borderRadius: 16,
                  marginBottom: 20,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 16,
                  background: '#ffffff',
                  border: '1px solid var(--border-subtle)',
                  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
                }}
              >
                {/* Search */}
                <div style={{ position: 'relative', flex: '1 1 280px' }}>
                  <input
                    type="text"
                    placeholder="Search published mocks by title, category, or shift..."
                    value={mockSearch}
                    onChange={(e) => setMockSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px 10px 38px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      background: '#ffffff',
                      color: 'var(--text-main)',
                      fontSize: '0.88rem',
                      outline: 'none'
                    }}
                  />
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                  />
                </div>

                {/* Filter & Actions */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 700 }}>Type:</span>
                    <select
                      value={mockTypeFilter}
                      onChange={(e) => setMockTypeFilter(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-medium)',
                        background: '#ffffff',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                        fontWeight: 600
                      }}
                    >
                      <option value="ALL">All Tests</option>
                      <option value="FULL">Full Length (120 Min)</option>
                      <option value="SECTIONAL">Sectional Drills (24 Min)</option>
                    </select>
                  </div>

                  <button
                    onClick={() => setActiveTab('ingest')}
                    className="btn btn-primary btn-sm"
                    style={{ gap: 6, fontWeight: 700 }}
                  >
                    <UploadCloud size={14} />
                    <span>Upload Answer Key PDF</span>
                  </button>

                  <button
                    onClick={handleClearAllMocks}
                    disabled={actionLoading || mocks.length === 0}
                    className="btn btn-outline btn-sm"
                    style={{
                      borderColor: 'rgba(239, 68, 68, 0.35)',
                      color: '#dc2626',
                      gap: 6,
                      fontWeight: 700
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Clear All Mocks</span>
                  </button>

                  <button
                    onClick={loadMocksData}
                    className="btn btn-soft btn-sm"
                    title="Refresh mock test list"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              {/* Published Mocks Table */}
              <div
                className="clay-card"
                style={{
                  padding: 0,
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                  background: '#ffffff',
                  boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)'
                }}
              >
                {loadingMocks ? (
                  <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                    <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading mock tests catalog...</p>
                  </div>
                ) : filteredMocks.length === 0 ? (
                  <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                    <div
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: '50%',
                        background: 'rgba(79, 70, 229, 0.08)',
                        border: '1px solid rgba(79, 70, 229, 0.25)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 16
                      }}
                    >
                      <FileText size={32} color="var(--primary)" />
                    </div>
                    <h3 style={{ color: 'var(--text-main)', fontSize: '1.2rem', marginBottom: 8, fontWeight: 700 }}>
                      No Mock Tests Found in Catalog
                    </h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: 460, margin: '0 auto 20px auto' }}>
                      Generate tests using the Exam Pattern Engine from your Question Bank, or ingest a CBT answer key directly.
                    </p>
                    <button
                      onClick={() => setActiveTab('ingest')}
                      className="btn btn-primary"
                      style={{ gap: 8 }}
                    >
                      <UploadCloud size={16} />
                      <span>Upload Shift PDF / DigiALM</span>
                    </button>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                      <thead>
                        <tr
                          style={{
                            background: '#f8fafc',
                            borderBottom: '2px solid var(--border-subtle)',
                            color: '#334155',
                            fontSize: '0.74rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            fontWeight: 800
                          }}
                        >
                          <th style={{ padding: '14px 18px' }}>Mock Title &amp; Category</th>
                          <th style={{ padding: '14px 18px' }}>Type &amp; Timer</th>
                          <th style={{ padding: '14px 18px' }}>Questions &amp; Sections</th>
                          <th style={{ padding: '14px 18px' }}>Date &amp; Shift</th>
                          <th style={{ padding: '14px 18px' }}>Rules</th>
                          <th style={{ padding: '14px 18px', textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMocks.map((mock) => {
                          const isFull = mock.mockType === 'FULL';
                          return (
                            <tr
                              key={mock.id}
                              style={{
                                borderBottom: '1px solid var(--border-subtle)',
                                transition: 'background 0.15s ease'
                              }}
                            >
                              <td style={{ padding: '14px 18px' }}>
                                <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.92rem', marginBottom: 3 }}>
                                  {mock.title}
                                </div>
                                <span style={{ fontSize: '0.76rem', color: '#0284c7', fontWeight: 700 }}>
                                  {mock.category}
                                </span>
                              </td>

                              <td style={{ padding: '14px 18px' }}>
                                <span
                                  style={{
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    padding: '4px 10px',
                                    borderRadius: 6,
                                    background: isFull ? 'rgba(124, 58, 237, 0.09)' : 'rgba(2, 132, 199, 0.09)',
                                    color: isFull ? '#6d28d9' : '#0284c7',
                                    border: isFull ? '1px solid rgba(124, 58, 237, 0.25)' : '1px solid rgba(2, 132, 199, 0.25)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5
                                  }}
                                >
                                  <Clock size={12} />
                                  {mock.durationMinutes} Min ({isFull ? 'Full' : 'Sectional'})
                                </span>
                              </td>

                              <td style={{ padding: '14px 18px' }}>
                                <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.86rem' }}>
                                  {mock.totalQuestions} Questions
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {mock.sections?.length || 1} Subsections (20 Qs each)
                                </div>
                              </td>

                              <td style={{ padding: '14px 18px' }}>
                                <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.84rem' }}>
                                  {mock.examDate || '29/09/2026'}
                                </div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                  {mock.shift} ({mock.shiftTiming || '09:00 AM - 11:00 AM'})
                                </div>
                              </td>

                              <td style={{ padding: '14px 18px' }}>
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: '#059669',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4
                                  }}
                                >
                                  <Lock size={11} /> No Section Switch
                                </span>
                              </td>

                              <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                                  <Link
                                    href={`/test/${mock.id}`}
                                    className="btn btn-soft btn-sm"
                                    style={{
                                      fontSize: '0.78rem',
                                      padding: '5px 10px',
                                      gap: 4,
                                      fontWeight: 700
                                    }}
                                  >
                                    <PlayCircle size={13} color="#4f46e5" />
                                    <span>Attempt</span>
                                  </Link>

                                  <button
                                    onClick={() => handleDeleteMock(mock.id, mock.title)}
                                    className="btn btn-outline btn-sm"
                                    title="Delete mock test"
                                    style={{
                                      padding: '5px 8px',
                                      color: '#dc2626',
                                      borderColor: 'rgba(239, 68, 68, 0.25)'
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: AI QUESTION BANK MANAGER                           */}
          {/* ========================================================= */}
          {activeTab === 'questionBank' && (
            <div>
              {/* Question Bank KPI Metrics */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: 14,
                  marginBottom: 20
                }}
              >
                <div
                  className="clay-card"
                  style={{
                    padding: '16px 20px',
                    borderRadius: 14,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase' }}>
                    Total Questions
                  </div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'Outfit', marginTop: 4 }}>
                    {bankStats?.totalQuestions || 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Across all subjects</div>
                </div>

                <div
                  className="clay-card"
                  style={{
                    padding: '16px 20px',
                    borderRadius: 14,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase' }}>
                    Confirmed Keys
                  </div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', fontFamily: 'Outfit', marginTop: 4 }}>
                    {bankStats?.confirmedCount || 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#059669' }}>Green-tick verified</div>
                </div>

                <div
                  className="clay-card"
                  style={{
                    padding: '16px 20px',
                    borderRadius: 14,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase' }}>
                    Pending / Uncertain
                  </div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit', marginTop: 4 }}>
                    {bankStats?.pendingCount || 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#d97706' }}>Requires validation</div>
                </div>

                <div
                  className="clay-card"
                  style={{
                    padding: '16px 20px',
                    borderRadius: 14,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800, textTransform: 'uppercase' }}>
                    Active Patterns
                  </div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#7c3aed', fontFamily: 'Outfit', marginTop: 4 }}>
                    {examPatterns.length}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#7c3aed' }}>Ready for generator</div>
                </div>
              </div>

              {/* Subject Pools Overview */}
              {bankStats?.subjects && Object.keys(bankStats.subjects).length > 0 && (
                <div
                  className="clay-card"
                  style={{
                    padding: '18px 22px',
                    borderRadius: 16,
                    marginBottom: 20,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                      Subject Quotas &amp; Unused Pools
                    </h3>
                    <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      Questions prioritized by test generator
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 12
                    }}
                  >
                    {Object.entries(bankStats.subjects).map(([subjName, sData]) => (
                      <div
                        key={subjName}
                        onClick={() => {
                          setBankSubjectFilter(subjName);
                        }}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: bankSubjectFilter === subjName ? 'rgba(79, 70, 229, 0.06)' : '#f8fafc',
                          border: bankSubjectFilter === subjName ? '1.5px solid var(--primary)' : '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.84rem', marginBottom: 4 }}>
                          {subjName}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.76rem' }}>
                          <span style={{ fontWeight: 800, color: 'var(--primary)' }}>{sData.total} Qs</span>
                          <span style={{ color: '#059669', fontWeight: 600 }}>• {sData.confirmed} Confirmed</span>
                          <span style={{ color: '#7c3aed', fontWeight: 600 }}>• {sData.unused} Unused</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Question Bank Filter Toolbar */}
              <div
                className="clay-card"
                style={{
                  padding: '16px 20px',
                  borderRadius: 16,
                  marginBottom: 20,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                  background: '#ffffff',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ position: 'relative', flex: '1 1 260px' }}>
                  <input
                    type="text"
                    placeholder="Search question text, topic, ID..."
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') loadQuestionBank(1);
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 14px 10px 38px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      background: '#ffffff',
                      color: 'var(--text-main)',
                      fontSize: '0.88rem',
                      outline: 'none'
                    }}
                  />
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <select
                    value={bankSubjectFilter}
                    onChange={(e) => setBankSubjectFilter(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      background: '#ffffff',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                      fontWeight: 600
                    }}
                  >
                    <option value="ALL">All Subjects</option>
                    <option value="General Awareness">General Awareness</option>
                    <option value="General Intelligence and Reasoning Ability">General Intelligence &amp; Reasoning</option>
                    <option value="Arithmetical and Numerical Ability">Arithmetical &amp; Numerical Ability</option>
                    <option value="Hindi Language and Comprehension">Hindi Language</option>
                    <option value="English Language and Comprehension">English Language</option>
                  </select>

                  <select
                    value={bankStatusFilter}
                    onChange={(e) => setBankStatusFilter(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--border-medium)',
                      background: '#ffffff',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                      fontWeight: 600
                    }}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="uncertain">Uncertain</option>
                    <option value="missing">Missing Answer</option>
                  </select>

                  <button
                    onClick={() => loadQuestionBank(1)}
                    className="btn btn-primary btn-sm"
                    style={{ gap: 6, fontWeight: 700 }}
                  >
                    <Filter size={14} />
                    <span>Filter</span>
                  </button>

                  <button
                    onClick={() => {
                      setBankSearch('');
                      setBankSubjectFilter('ALL');
                      setBankStatusFilter('ALL');
                      loadQuestionBank(1);
                    }}
                    className="btn btn-soft btn-sm"
                    title="Reset filters"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              {/* Questions List */}
              <div
                className="clay-card"
                style={{
                  padding: 0,
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                  background: '#ffffff'
                }}
              >
                {bankLoading ? (
                  <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                    <RefreshCw size={28} className="animate-spin" style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading questions from bank...</p>
                  </div>
                ) : bankQuestions.length === 0 ? (
                  <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                    <Database size={36} color="var(--primary)" style={{ margin: '0 auto 14px' }} />
                    <h3 style={{ color: 'var(--text-main)', fontSize: '1.2rem', marginBottom: 8, fontWeight: 700 }}>
                      No Questions in Question Bank
                    </h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: 460, margin: '0 auto 20px auto' }}>
                      Upload an official CBT answer key PDF or paste a link to populate the Question Bank with categorized questions.
                    </p>
                    <button
                      onClick={() => setActiveTab('ingest')}
                      className="btn btn-primary"
                      style={{ gap: 8 }}
                    >
                      <UploadCloud size={16} />
                      <span>Ingest Questions to Bank</span>
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-subtle)', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#334155' }}>
                        Showing {bankQuestions.length} of {bankPagination.total} Questions
                      </span>
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        Page {bankPagination.page} of {bankPagination.totalPages}
                      </span>
                    </div>

                    <div style={{ divideY: '1px solid var(--border-subtle)' }}>
                      {bankQuestions.map((q, idx) => (
                        <div
                          key={q.id || idx}
                          style={{
                            padding: '18px 22px',
                            borderBottom: '1px solid var(--border-subtle)',
                            background: '#ffffff',
                            transition: 'background 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  background: 'rgba(79, 70, 229, 0.08)',
                                  color: 'var(--primary)',
                                  border: '1px solid rgba(79, 70, 229, 0.2)'
                                }}
                              >
                                {q.subject}
                              </span>

                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  background: '#f1f5f9',
                                  color: '#334155'
                                }}
                              >
                                {q.topic || 'General'}
                              </span>

                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: 6,
                                  background: q.answerStatus === 'confirmed' ? '#dcfce7' : '#fef3c7',
                                  color: q.answerStatus === 'confirmed' ? '#15803d' : '#b45309',
                                  border: q.answerStatus === 'confirmed' ? '1px solid #86efac' : '1px solid #fde68a'
                                }}
                              >
                                {q.answerStatus?.toUpperCase()}
                              </span>

                              {q.usedInMockIds && q.usedInMockIds.length > 0 && (
                                <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
                                  Used in {q.usedInMockIds.length} mock(s)
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <button
                                onClick={() => setEditingQuestion({ ...q })}
                                className="btn btn-soft btn-sm"
                                style={{ padding: '4px 8px', fontSize: '0.75rem', gap: 4 }}
                              >
                                <Edit3 size={12} />
                                <span>Edit</span>
                              </button>

                              <button
                                onClick={() => handleDeleteBankQuestion(q.id)}
                                className="btn btn-outline btn-sm"
                                style={{ padding: '4px 8px', color: '#dc2626', borderColor: 'rgba(239, 68, 68, 0.25)' }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {q.passage && (
                            <div
                              style={{
                                padding: '10px 14px',
                                borderRadius: 8,
                                background: '#f8fafc',
                                border: '1px solid var(--border-subtle)',
                                fontSize: '0.82rem',
                                color: '#475569',
                                marginBottom: 10,
                                fontStyle: 'italic'
                              }}
                            >
                              <strong>Passage:</strong> {q.passage.slice(0, 240)}...
                            </div>
                          )}

                          <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.92rem', marginBottom: 12 }}>
                            {q.questionText}
                          </div>

                          {/* Options grid */}
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                              gap: 8
                            }}
                          >
                            {(q.options || []).map((opt, optIdx) => {
                              const isCorrect = optIdx === q.correctOptionIndex;
                              return (
                                <div
                                  key={opt.key || optIdx}
                                  style={{
                                    padding: '8px 12px',
                                    borderRadius: 8,
                                    border: isCorrect ? '1.5px solid #10b981' : '1px solid var(--border-subtle)',
                                    background: isCorrect ? 'rgba(16, 185, 129, 0.08)' : '#ffffff',
                                    fontSize: '0.84rem',
                                    color: isCorrect ? '#065f46' : 'var(--text-main)',
                                    fontWeight: isCorrect ? 800 : 500,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8
                                  }}
                                >
                                  <span
                                    style={{
                                      width: 20,
                                      height: 20,
                                      borderRadius: '50%',
                                      display: 'grid',
                                      placeItems: 'center',
                                      fontSize: '0.72rem',
                                      fontWeight: 800,
                                      background: isCorrect ? '#10b981' : '#f1f5f9',
                                      color: isCorrect ? '#ffffff' : '#334155'
                                    }}
                                  >
                                    {opt.key || String.fromCharCode(65 + optIdx)}
                                  </span>
                                  <span style={{ flex: 1 }}>{opt.text || opt}</span>
                                  {isCorrect && <Check size={14} color="#059669" />}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Pagination Bar */}
                    {bankPagination.totalPages > 1 && (
                      <div
                        style={{
                          padding: '14px 20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: '#f8fafc'
                        }}
                      >
                        <button
                          disabled={bankPagination.page <= 1}
                          onClick={() => loadQuestionBank(bankPagination.page - 1)}
                          className="btn btn-soft btn-sm"
                        >
                          Previous
                        </button>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#334155' }}>
                          Page {bankPagination.page} of {bankPagination.totalPages}
                        </span>
                        <button
                          disabled={bankPagination.page >= bankPagination.totalPages}
                          onClick={() => loadQuestionBank(bankPagination.page + 1)}
                          className="btn btn-soft btn-sm"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: EXAM PATTERN & TEST GENERATOR                      */}
          {/* ========================================================= */}
          {activeTab === 'generator' && (
            <div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: 20
                }}
              >
                {/* Configuration Panel */}
                <div
                  className="clay-card"
                  style={{
                    padding: '24px',
                    borderRadius: 18,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                    <Cpu size={20} color="var(--primary)" />
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                      Exam Pattern Configuration
                    </h2>
                  </div>

                  <div className="form-field" style={{ marginBottom: 16 }}>
                    <label style={{ color: '#0f172a', fontWeight: 800 }}>Select Exam Pattern Template</label>
                    <select
                      value={selectedPatternId}
                      onChange={(e) => setSelectedPatternId(e.target.value)}
                      style={{
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1.5px solid var(--border-medium)',
                        background: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        color: 'var(--text-main)'
                      }}
                    >
                      {examPatterns.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.totalQuestions} Qs • {p.durationMinutes} Min)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field" style={{ marginBottom: 16 }}>
                    <label style={{ color: '#0f172a', fontWeight: 800 }}>Target Exam Category</label>
                    <select
                      value={targetCategory}
                      onChange={(e) => setTargetCategory(e.target.value)}
                      style={{
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1.5px solid var(--border-medium)',
                        background: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        color: 'var(--text-main)'
                      }}
                    >
                      {DSSSB_EXAM_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                    <div className="form-field">
                      <label style={{ color: '#0f172a', fontWeight: 800 }}>Test Type</label>
                      <select
                        value={genTestType}
                        onChange={(e) => setGenTestType(e.target.value)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1.5px solid var(--border-medium)',
                          background: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.86rem'
                        }}
                      >
                        <option value="FULL">Full Mock Test</option>
                        <option value="SECTIONAL">Sectional Drill</option>
                      </select>
                    </div>

                    <div className="form-field">
                      <label style={{ color: '#0f172a', fontWeight: 800 }}>Number of Tests</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={genCount}
                        onChange={(e) => setGenCount(e.target.value)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1.5px solid var(--border-medium)',
                          background: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.86rem'
                        }}
                      />
                    </div>
                  </div>

                  {genTestType === 'SECTIONAL' && (
                    <div className="form-field" style={{ marginBottom: 16 }}>
                      <label style={{ color: '#0f172a', fontWeight: 800 }}>Subject for Drill</label>
                      <select
                        value={genSubject}
                        onChange={(e) => setGenSubject(e.target.value)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1.5px solid var(--border-medium)',
                          background: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.86rem'
                        }}
                      >
                        <option value="General Awareness">General Awareness</option>
                        <option value="General Intelligence and Reasoning Ability">General Intelligence &amp; Reasoning</option>
                        <option value="Arithmetical and Numerical Ability">Arithmetical &amp; Numerical Ability</option>
                        <option value="Hindi Language and Comprehension">Hindi Language</option>
                        <option value="English Language and Comprehension">English Language</option>
                      </select>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
                    <div className="form-field">
                      <label style={{ color: '#0f172a', fontWeight: 800 }}>Shift</label>
                      <input
                        type="text"
                        value={genShift}
                        onChange={(e) => setGenShift(e.target.value)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1.5px solid var(--border-medium)',
                          background: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.86rem'
                        }}
                      />
                    </div>

                    <div className="form-field">
                      <label style={{ color: '#0f172a', fontWeight: 800 }}>Exam Date</label>
                      <input
                        type="text"
                        value={genExamDate}
                        onChange={(e) => setGenExamDate(e.target.value)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: '1.5px solid var(--border-medium)',
                          background: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.86rem'
                        }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid var(--border-subtle)',
                      marginBottom: 20
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={genAllowReuse}
                        onChange={(e) => setGenAllowReuse(e.target.checked)}
                        style={{ width: 18, height: 18, accentColor: 'var(--primary)' }}
                      />
                      <div>
                        <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.86rem' }}>
                          Allow Controlled Question Reuse
                        </span>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                          If unchecked, only completely unused questions are selected.
                        </div>
                      </div>
                    </label>
                  </div>

                  <button
                    onClick={handleGenerateTests}
                    disabled={generatingTests || (genTestType === 'FULL' && readinessData && !readinessData.isFullMockReady && !genAllowReuse)}
                    className="btn btn-primary"
                    style={{
                      width: '100%',
                      padding: '14px',
                      fontSize: '0.96rem',
                      fontWeight: 800,
                      gap: 8,
                      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)'
                    }}
                  >
                    {generatingTests ? (
                      <>
                        <RefreshCw size={18} className="animate-spin" />
                        <span>Generating Non-Overlapping Tests...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={18} />
                        <span>Generate &amp; Publish {genCount} Test(s)</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Readiness Report Panel */}
                <div
                  className="clay-card"
                  style={{
                    padding: '24px',
                    borderRadius: 18,
                    background: '#ffffff',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FileCheck size={20} color="#059669" />
                      <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                        Question Bank Readiness
                      </h2>
                    </div>

                    <button
                      onClick={checkReadiness}
                      className="btn btn-soft btn-sm"
                      title="Re-evaluate readiness"
                    >
                      <RefreshCw size={14} className={checkingReadiness ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {readinessData ? (
                    <div>
                      {/* Full Mock Readiness Badge */}
                      <div
                        style={{
                          padding: '14px 18px',
                          borderRadius: 12,
                          background: readinessData.isFullMockReady ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
                          border: readinessData.isFullMockReady ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(239, 68, 68, 0.25)',
                          marginBottom: 20
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {readinessData.isFullMockReady ? (
                            <CheckCircle2 size={22} color="#059669" />
                          ) : (
                            <AlertTriangle size={22} color="#dc2626" />
                          )}
                          <div>
                            <div style={{ fontWeight: 800, color: readinessData.isFullMockReady ? '#047857' : '#b91c1c', fontSize: '0.94rem' }}>
                              {readinessData.isFullMockReady
                                ? `Ready: Can generate up to ${readinessData.maxPossibleFullMocks} Full Mock(s) without reuse!`
                                : 'Full Mock Generation Blocked: Insufficient Questions in Bank'}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: readinessData.isFullMockReady ? '#065f46' : '#991b1b', marginTop: 2 }}>
                              {readinessData.isFullMockReady
                                ? 'All required subjects meet or exceed quota criteria.'
                                : 'Upload more answer keys or use Sectional Drills for available subjects.'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Section Progress Bars */}
                      <div style={{ display: 'grid', gap: 14 }}>
                        {readinessData.sections?.map((sec, idx) => {
                          const percent = Math.min(100, Math.round((sec.totalAvailable / sec.requiredPerMock) * 100));
                          const isOk = sec.isSufficient;
                          return (
                            <div
                              key={idx}
                              style={{
                                padding: '12px 14px',
                                borderRadius: 10,
                                background: '#f8fafc',
                                border: '1px solid var(--border-subtle)'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                <span style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.86rem' }}>
                                  {sec.sectionName}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.76rem',
                                    fontWeight: 800,
                                    color: isOk ? '#059669' : '#dc2626'
                                  }}
                                >
                                  {sec.totalAvailable} / {sec.requiredPerMock} Qs ({percent}%)
                                </span>
                              </div>

                              {/* Progress bar */}
                              <div style={{ width: '100%', height: 7, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
                                <div
                                  style={{
                                    width: `${percent}%`,
                                    height: '100%',
                                    borderRadius: 999,
                                    background: isOk ? '#10b981' : '#ef4444',
                                    transition: 'width 0.3s ease'
                                  }}
                                />
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.72rem', color: '#64748b' }}>
                                <span>Unused: {sec.unusedAvailable} Qs</span>
                                {!isOk ? (
                                  <span style={{ color: '#dc2626', fontWeight: 700 }}>⚠️ Deficit: {sec.deficit} needed</span>
                                ) : (
                                  <span style={{ color: '#059669', fontWeight: 700 }}>Can generate {sec.possibleSectionalTests} drill(s)</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div style={{ padding: '40px 16px', textAlign: 'center', color: '#64748b' }}>
                      <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 8px' }} />
                      <p style={{ fontSize: '0.86rem' }}>Evaluating pattern readiness against question bank...</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: INGEST PDF / URL                                    */}
          {/* ========================================================= */}
          {activeTab === 'ingest' && (
            <div>
              <div
                className="clay-card"
                style={{
                  padding: '28px',
                  borderRadius: 18,
                  background: '#ffffff',
                  border: '1px solid var(--border-subtle)',
                  maxWidth: 900,
                  margin: '0 auto'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                  <UploadCloud size={24} color="var(--primary)" />
                  <div>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                      Intelligent Document Ingestion Engine
                    </h2>
                    <p style={{ fontSize: '0.84rem', color: '#64748b', margin: '3px 0 0 0' }}>
                      Feed official answer keys into the AI Question Bank or instantly publish as full length &amp; sectional mocks.
                    </p>
                  </div>
                </div>

                {/* Option 1: PDF Upload */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem', display: 'block', marginBottom: 8 }}>
                    Upload Official Response Sheet PDF (TCS iON / DSSSB CBT)
                  </label>

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: '2px dashed #cbd5e1',
                      borderRadius: 14,
                      padding: '30px 20px',
                      textAlign: 'center',
                      background: pdfFile ? 'rgba(79, 70, 229, 0.04)' : '#f8fafc',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                    <FileText size={36} color="var(--primary)" style={{ margin: '0 auto 10px' }} />
                    <div style={{ fontWeight: 800, color: 'var(--text-main)', fontSize: '0.94rem' }}>
                      {pdfFile ? pdfFile.name : 'Click to select or drag and drop official Answer Key PDF'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4 }}>
                      Extracts all sections, questions, and green-tick verified keys automatically.
                    </div>
                  </div>

                  {pdfFile && (
                    <button
                      onClick={handleParsePdf}
                      disabled={parsingPdf}
                      className="btn btn-primary"
                      style={{ marginTop: 12, gap: 8, fontWeight: 700 }}
                    >
                      {parsingPdf ? (
                        <>
                          <RefreshCw size={16} className="animate-spin" />
                          <span>Extracting Questions...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} />
                          <span>Parse &amp; Analyze PDF</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Divider */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '24px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                  <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 800, textTransform: 'uppercase' }}>OR</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                </div>

                {/* Option 2: DigiALM URL */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.88rem', display: 'block', marginBottom: 8 }}>
                    Fetch from DigiALM / Online Response Key URL
                  </label>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <input
                      type="url"
                      placeholder="https://cdn.digialm.com/.../per/g21/pub/.../index.html"
                      value={digiAlmUrl}
                      onChange={(e) => setDigiAlmUrl(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '11px 14px',
                        borderRadius: 10,
                        border: '1.5px solid var(--border-medium)',
                        background: '#ffffff',
                        color: 'var(--text-main)',
                        fontSize: '0.88rem'
                      }}
                    />
                    <button
                      onClick={handleParseUrl}
                      disabled={parsingUrl || !digiAlmUrl.trim()}
                      className="btn btn-primary"
                      style={{ fontWeight: 700, gap: 6, whiteSpace: 'nowrap' }}
                    >
                      {parsingUrl ? <RefreshCw size={16} className="animate-spin" /> : <ExternalLink size={16} />}
                      <span>Fetch Link</span>
                    </button>
                  </div>
                </div>

                {/* Parsed Result Preview & Ingestion Controls */}
                {parsedMockData && (
                  <div
                    style={{
                      marginTop: 28,
                      padding: '20px',
                      borderRadius: 14,
                      background: '#f8fafc',
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                        Extraction Summary: {parsedMockData.examName}
                      </h3>
                      <span
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          padding: '3px 10px',
                          borderRadius: 999,
                          background: '#dcfce7',
                          color: '#15803d'
                        }}
                      >
                        {parsedMockData.totalQuestions} Questions Extracted
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                        gap: 10,
                        marginBottom: 16,
                        fontSize: '0.82rem'
                      }}
                    >
                      <div style={{ padding: '8px 12px', borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                        <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Date &amp; Shift</span>
                        <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.examDate} • {parsedMockData.shift}</strong>
                      </div>
                      <div style={{ padding: '8px 12px', borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                        <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Sections</span>
                        <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.sections?.length || 5} Subsections</strong>
                      </div>
                      <div style={{ padding: '8px 12px', borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)' }}>
                        <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Subject Groups</span>
                        <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.subjectGroups?.length || 5} Subjects</strong>
                      </div>
                    </div>

                    {/* Redundancy Alert if duplicate */}
                    {parsedMockData.redundancy?.isDuplicate && (
                      <div
                        style={{
                          padding: '12px 16px',
                          borderRadius: 10,
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#b91c1c',
                          fontSize: '0.82rem',
                          marginBottom: 16
                        }}
                      >
                        <strong>⚠️ Duplicate Pattern Alert:</strong> {parsedMockData.redundancy.reason}
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={allowOverwrite}
                            onChange={(e) => setAllowOverwrite(e.target.checked)}
                            style={{ accentColor: 'var(--primary)' }}
                          />
                          <span style={{ fontWeight: 700 }}>Overwrite / Update existing mock in catalog</span>
                        </label>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <button
                        onClick={handleIngestToQuestionBank}
                        disabled={ingestingToBank}
                        className="btn btn-primary"
                        style={{
                          flex: '1 1 220px',
                          padding: '12px 18px',
                          fontWeight: 800,
                          gap: 8,
                          background: 'linear-gradient(135deg, #059669, #047857)'
                        }}
                      >
                        {ingestingToBank ? <RefreshCw size={16} className="animate-spin" /> : <Database size={16} />}
                        <span>1. Add to Question Bank (Recommended)</span>
                      </button>

                      <button
                        onClick={handleDirectPublish}
                        disabled={publishingMocks || (parsedMockData.redundancy?.isDuplicate && !allowOverwrite)}
                        className="btn btn-soft"
                        style={{
                          flex: '1 1 220px',
                          padding: '12px 18px',
                          fontWeight: 800,
                          gap: 8
                        }}
                      >
                        {publishingMocks ? <RefreshCw size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        <span>2. Direct Instant Publish (1 Full + 5 Sec)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Edit Question Modal */}
      {editingQuestion && (
        <div className="modal-overlay" onClick={() => setEditingQuestion(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                Edit Bank Question ({editingQuestion.id})
              </h3>
              <button
                onClick={() => setEditingQuestion(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                <X size={20} color="#64748b" />
              </button>
            </div>

            <div className="form-field" style={{ marginBottom: 14 }}>
              <label style={{ color: '#0f172a', fontWeight: 800 }}>Question Text</label>
              <textarea
                rows={3}
                value={editingQuestion.questionText}
                onChange={(e) => setEditingQuestion({ ...editingQuestion, questionText: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: 8,
                  border: '1.5px solid var(--border-medium)',
                  background: '#ffffff',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.88rem'
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div className="form-field">
                <label style={{ color: '#0f172a', fontWeight: 800 }}>Subject</label>
                <input
                  type="text"
                  value={editingQuestion.subject}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, subject: e.target.value })}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1.5px solid var(--border-medium)',
                    background: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.86rem'
                  }}
                />
              </div>

              <div className="form-field">
                <label style={{ color: '#0f172a', fontWeight: 800 }}>Topic</label>
                <input
                  type="text"
                  value={editingQuestion.topic}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, topic: e.target.value })}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1.5px solid var(--border-medium)',
                    background: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.86rem'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div className="form-field">
                <label style={{ color: '#0f172a', fontWeight: 800 }}>Correct Option Index (0=A, 1=B, 2=C, 3=D)</label>
                <select
                  value={editingQuestion.correctOptionIndex}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, correctOptionIndex: parseInt(e.target.value, 10) })}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1.5px solid var(--border-medium)',
                    background: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.86rem'
                  }}
                >
                  <option value={0}>Option A</option>
                  <option value={1}>Option B</option>
                  <option value={2}>Option C</option>
                  <option value={3}>Option D</option>
                </select>
              </div>

              <div className="form-field">
                <label style={{ color: '#0f172a', fontWeight: 800 }}>Answer Confirmation Status</label>
                <select
                  value={editingQuestion.answerStatus}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, answerStatus: e.target.value })}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1.5px solid var(--border-medium)',
                    background: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.86rem'
                  }}
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="uncertain">Uncertain</option>
                  <option value="missing">Missing</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button onClick={() => setEditingQuestion(null)} className="btn btn-outline btn-sm">
                Cancel
              </button>
              <button onClick={handleSaveQuestionEdit} className="btn btn-primary btn-sm" style={{ fontWeight: 800 }}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}