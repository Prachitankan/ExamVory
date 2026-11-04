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
  BookOpen
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { fetchApi } from '../../../utils/api';
import { DSSSB_EXAM_CATEGORIES } from '../../../utils/categories';

export default function AdminMockHandlePage() {
  const router = useRouter();
  const { user, isAdmin, token, loading: authLoading } = useAuth();
  const fileInputRef = useRef(null);

  // Mocks Data States
  const [mocks, setMocks] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });

  // Mocks Filters & Search
  const [mockSearch, setMockSearch] = useState('');
  const [mockTypeFilter, setMockTypeFilter] = useState('ALL'); // 'ALL' | 'FULL' | 'SECTIONAL'

  // PDF / HTML Parser & Generator States
  const [pdfFile, setPdfFile] = useState(null);
  const [digiAlmUrl, setDigiAlmUrl] = useState('');
  const [parsingPdf, setParsingPdf] = useState(false);
  const [parsingUrl, setParsingUrl] = useState(false);
  const [parsedMockData, setParsedMockData] = useState(null);
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  const [previewSectionIndex, setPreviewSectionIndex] = useState(0);
  const [publishingMocks, setPublishingMocks] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Overrides for parsed PDF
  const [overrideExamName, setOverrideExamName] = useState('');
  const [overrideCategory, setOverrideCategory] = useState(DSSSB_EXAM_CATEGORIES[0]?.name || 'Assistant Section Officer (ASO)');
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideShift, setOverrideShift] = useState('Shift 1');
  const [overrideShiftTiming, setOverrideShiftTiming] = useState('09:00 AM - 11:00 AM');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
      return;
    }
    if (user && user.role === 'admin') {
      loadMocksData();
    }
  }, [user, authLoading, router]);

  const loadMocksData = async () => {
    setLoading(true);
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
      setLoading(false);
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

  const handlePublishMocks = async () => {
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
      setShowUploadModal(false);
      setAllowOverwrite(false);
      await loadMocksData();
    } catch (err) {
      console.error('Publish mocks error:', err);
      setMsg({ text: 'Publishing failed: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setPublishingMocks(false);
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
      setMsg({ text: 'All mock tests and dummy data have been removed from the database.', type: 'success' });
      await loadMocksData();
    } catch (err) {
      setMsg({ text: 'Failed to clear mock tests: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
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
          padding: '36px 0 24px 0',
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
              marginBottom: 24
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
                  Admin Mock Handle Page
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
                Mock Tests &amp; Shift Papers Management
              </h1>

              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
                Upload CBT answer key PDFs or DigiALM links, auto-generate authentic full &amp; sectional tests, review questions &amp; answers, and launch simulations.
              </p>
            </div>

            {/* Top Action Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                onClick={() => setShowUploadModal(true)}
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
                <span>Upload Shift PDF &amp; Make Mock</span>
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

          {/* KPI Stat Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 14
            }}
          >
            <div
              className="clay-card"
              style={{
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Published Mock Tests
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'Outfit', marginTop: 4 }}>
                {mocks.length}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Active in Catalog</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Full-Length Mocks
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#7c3aed', fontFamily: 'Outfit', marginTop: 4 }}>
                {fullMocksCount}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>120 Min • 200 Questions</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Sectional Drills
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0284c7', fontFamily: 'Outfit', marginTop: 4 }}>
                {sectionalMocksCount}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>24 Min • 40 Questions</div>
            </div>

            <div
              className="clay-card"
              style={{
                padding: '16px 20px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
              }}
            >
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Total Test Attempts
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit', marginTop: 4 }}>
                {metrics.totalAttemptsCompleted || 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Tracked in Database</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Mock Management Section (Exact Circled Section) */}
      <section style={{ padding: '30px 0' }}>
        <div className="container">
          {/* Controls Bar */}
          <div
            className="clay-card"
            style={{
              padding: '18px 22px',
              borderRadius: 18,
              marginBottom: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              background: 'var(--bg-surface)',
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
                  padding: '11px 14px 11px 38px',
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-input)',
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
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>Type:</span>
                <select
                  value={mockTypeFilter}
                  onChange={(e) => setMockTypeFilter(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-input)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600
                  }}
                >
                  <option value="ALL">All Tests</option>
                  <option value="FULL">Full Mocks (120 Min)</option>
                  <option value="SECTIONAL">Sectional Tests (24 Min)</option>
                </select>
              </div>

              <button
                onClick={() => setShowUploadModal(true)}
                className="btn btn-primary btn-sm"
                style={{ fontWeight: 700, gap: 6 }}
              >
                <UploadCloud size={14} />
                <span>Upload Answer Key PDF</span>
              </button>

              <button
                onClick={handleClearAllMocks}
                className="btn btn-soft btn-sm"
                style={{ borderColor: 'rgba(239, 68, 68, 0.4)', color: '#dc2626', fontWeight: 600 }}
                title="Remove all dummy / example mocks"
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
              borderRadius: 18,
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)'
            }}
          >
            {loading ? (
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
                  No Mock Tests Found
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: 460, margin: '0 auto 20px auto' }}>
                  Upload an official CBT answer key PDF or paste a DigiALM link to automatically generate authentic Full Length (120 min) and Sectional (24 min) tests.
                </p>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="btn btn-primary"
                  style={{ gap: 8 }}
                >
                  <UploadCloud size={16} />
                  <span>Upload Shift PDF &amp; Make Mock</span>
                </button>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                  <thead>
                    <tr
                      style={{
                        background: '#f8fafc',
                        borderBottom: '1px solid var(--border-subtle)',
                        color: 'var(--text-muted)',
                        fontSize: '0.74rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        fontWeight: 700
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
                            <div style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: 3 }}>
                              {mock.title}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#0284c7', fontWeight: 600 }}>
                              {mock.category}
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: 6,
                                background: isFull ? 'rgba(79, 70, 229, 0.08)' : 'rgba(2, 132, 199, 0.08)',
                                color: isFull ? 'var(--primary)' : '#0284c7',
                                border: isFull ? '1px solid rgba(79, 70, 229, 0.25)' : '1px solid rgba(2, 132, 199, 0.25)'
                              }}
                            >
                              <Clock size={11} />
                              {isFull ? '120 Min (Full)' : '24 Min (Sectional)'}
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                              {mock.totalQuestions || mock.questions?.length || 200} Questions
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {mock.sections?.length || 1} Subsections (20 Qs each)
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                              {mock.examDate || 'Recent'}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              {mock.shift} {mock.shiftTiming ? `(${mock.shiftTiming})` : ''}
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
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
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                              <Link
                                href={`/test/${mock.id}`}
                                className="btn btn-soft btn-sm"
                                style={{ fontSize: '0.78rem', padding: '5px 10px', gap: 5, fontWeight: 600 }}
                                title="Open Test Simulation"
                                target="_blank"
                              >
                                <PlayCircle size={13} color="var(--primary)" />
                                <span>Attempt</span>
                              </Link>

                              <button
                                onClick={() => handleDeleteMock(mock.id, mock.title)}
                                className="btn btn-soft btn-sm"
                                style={{
                                  fontSize: '0.78rem',
                                  padding: '5px 10px',
                                  color: '#dc2626',
                                  borderColor: 'rgba(239, 68, 68, 0.3)'
                                }}
                                title="Delete Mock Test"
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
      </section>

      {/* ========================================================= */}
      {/* UPLOAD & PARSE PDF / DIGIALM MODAL                        */}
      {/* ========================================================= */}
      {showUploadModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto'
          }}
        >
          <div
            className="clay-card"
            style={{
              width: '100%',
              maxWidth: parsedMockData ? 900 : 580,
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '32px 28px',
              borderRadius: 24,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.25)'
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Sparkles size={18} color="var(--primary)" />
                  <span style={{ fontSize: '0.76rem', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase' }}>
                    TCS iON Shift Paper Auto-Generator
                  </span>
                </div>
                <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)', margin: 0, fontFamily: 'Outfit' }}>
                  {parsedMockData ? 'Review & Publish Mock Test' : 'Upload CBT Answer Key PDF'}
                </h2>
              </div>

              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setParsedMockData(null);
                  setPdfFile(null);
                }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* STEP 1: Select & Parse PDF or DigiALM Link */}
            {!parsedMockData && (
              <div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', lineHeight: 1.5, marginBottom: 20 }}>
                  Enter any official <strong>DigiALM Answer Key link</strong> or upload an answer key <strong>PDF / HTML file</strong>. Our engine extracts the <strong>Exam Name</strong>, <strong>Date</strong>, <strong>Shift Time</strong>, divides each 40-question subject into <strong>two sequential 20-20 subsections</strong>, matches <strong>green right tick answers</strong>, and generates <strong>1 Full Mock (120 min)</strong> + <strong>5 Sectional Tests (24 min)</strong>.
                </p>

                {/* Option 1: Direct DigiALM URL */}
                <div
                  style={{
                    background: 'rgba(79, 70, 229, 0.05)',
                    border: '1px solid rgba(79, 70, 229, 0.25)',
                    borderRadius: 16,
                    padding: '20px',
                    marginBottom: 22
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--primary)', fontWeight: 800, fontSize: '0.9rem', marginBottom: 6 }}>
                    <ExternalLink size={17} />
                    <span>Option 1: Paste DigiALM Answer Key Link (Instant Fetch)</span>
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', margin: '0 0 12px 0' }}>
                    Paste the full TCS iON DigiALM assessment URL (e.g., https://cdn.digialm.com/.../candidate_response.html).
                  </p>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="url"
                      value={digiAlmUrl}
                      onChange={(e) => setDigiAlmUrl(e.target.value)}
                      placeholder="https://cdn.digialm.com/.../candidate_response.html"
                      style={{
                        flex: 1,
                        minWidth: 260,
                        padding: '12px 14px',
                        borderRadius: 10,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem'
                      }}
                    />
                    <button
                      onClick={handleParseUrl}
                      disabled={parsingUrl || !digiAlmUrl}
                      className="btn btn-primary"
                      style={{
                        padding: '12px 20px',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      {parsingUrl ? (
                        <>
                          <RefreshCw size={16} className="animate-spin" />
                          <span>Fetching &amp; Parsing 200 Qs...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} />
                          <span>Fetch &amp; Parse Live</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div style={{ textAlign: 'center', margin: '14px 0', color: 'var(--text-dim)', fontSize: '0.8rem', fontWeight: 700 }}>
                  ── OR UPLOAD SAVED FILE ──
                </div>

                {/* Option 2: Drop Zone for PDF / HTML */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: '2px dashed rgba(79, 70, 229, 0.4)',
                    borderRadius: 16,
                    padding: '30px 20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: '#f8fafc',
                    transition: 'all 0.2s ease',
                    marginBottom: 20
                  }}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".pdf,.html,.htm"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />

                  <div
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: '50%',
                      background: 'rgba(79, 70, 229, 0.1)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 10
                    }}
                  >
                    <UploadCloud size={26} color="var(--primary)" />
                  </div>

                  <div style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '0.94rem', marginBottom: 4 }}>
                    {pdfFile ? pdfFile.name : 'Option 2: Click to Browse or Drop Answer Key PDF / HTML File Here'}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {pdfFile ? `${(pdfFile.size / (1024 * 1024)).toFixed(2)} MB file selected` : 'Supports standard 200 Questions or 100 Questions DigiALM / TCS iON files'}
                  </div>
                </div>

                {pdfFile && (
                  <button
                    onClick={handleParsePdf}
                    disabled={parsingPdf}
                    className="btn btn-primary"
                    style={{
                      width: '100%',
                      padding: '14px',
                      fontWeight: 700,
                      fontSize: '0.94rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8
                    }}
                  >
                    {parsingPdf ? (
                      <>
                        <RefreshCw size={18} className="animate-spin" />
                        <span>Extracting Questions &amp; Matching Green Ticks...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={18} />
                        <span>Analyze &amp; Parse Uploaded File</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {/* STEP 2: Preview & Publish */}
            {parsedMockData && (
              <div>
                {/* Detected Details Form */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 14,
                    background: '#f8fafc',
                    padding: 16,
                    borderRadius: 14,
                    border: '1px solid var(--border-subtle)',
                    marginBottom: 20
                  }}
                >
                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      Exam Subject / Name:
                    </label>
                    <input
                      type="text"
                      value={overrideExamName}
                      onChange={(e) => setOverrideExamName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-main)',
                        fontSize: '0.84rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      Exam Category:
                    </label>
                    <select
                      value={overrideCategory}
                      onChange={(e) => setOverrideCategory(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-main)',
                        fontSize: '0.84rem'
                      }}
                    >
                      {DSSSB_EXAM_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      Date of Exam Held:
                    </label>
                    <input
                      type="text"
                      value={overrideDate}
                      onChange={(e) => setOverrideDate(e.target.value)}
                      placeholder="DD/MM/YYYY"
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-main)',
                        fontSize: '0.84rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                      Shift &amp; Timing:
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select
                        value={overrideShift}
                        onChange={(e) => setOverrideShift(e.target.value)}
                        style={{
                          width: '45%',
                          padding: '8px 6px',
                          borderRadius: 8,
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-main)',
                          fontSize: '0.82rem'
                        }}
                      >
                        <option value="Shift 1">Shift 1</option>
                        <option value="Shift 2">Shift 2</option>
                        <option value="Shift 3">Shift 3</option>
                      </select>
                      <input
                        type="text"
                        value={overrideShiftTiming}
                        onChange={(e) => setOverrideShiftTiming(e.target.value)}
                        placeholder="e.g. 09:00 AM - 11:00 AM"
                        style={{
                          width: '55%',
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-main)',
                          fontSize: '0.82rem'
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Configurations to be landed */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                    gap: 12,
                    marginBottom: 20
                  }}
                >
                  <div
                    style={{
                      background: 'rgba(79, 70, 229, 0.06)',
                      border: '1px solid rgba(79, 70, 229, 0.25)',
                      borderRadius: 12,
                      padding: 14
                    }}
                  >
                    <div style={{ color: 'var(--primary)', fontWeight: 800, fontSize: '0.82rem', marginBottom: 4 }}>
                      🏆 1 FULL MOCK TEST CONFIGURATION
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      <li>Total Questions: <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.totalQuestions} Questions</strong></li>
                      <li>Time Duration: <strong style={{ color: 'var(--text-main)' }}>120 Minutes Combined</strong> (No sectional timer)</li>
                      <li>Section Progression: <strong style={{ color: '#059669' }}>Strict Lock</strong> (No section switch allowed)</li>
                      <li>Sections: <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.sections.length} Subsections (20 Qs each)</strong></li>
                    </ul>
                  </div>

                  <div
                    style={{
                      background: 'rgba(2, 132, 199, 0.06)',
                      border: '1px solid rgba(2, 132, 199, 0.25)',
                      borderRadius: 12,
                      padding: 14
                    }}
                  >
                    <div style={{ color: '#0284c7', fontWeight: 800, fontSize: '0.82rem', marginBottom: 4 }}>
                      ⚡ 5 SECTIONAL DRILLS CONFIGURATION
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      <li>Subject Tests: <strong style={{ color: 'var(--text-main)' }}>5 Sectional Mocks</strong> (GA, Reasoning, Math, Hindi, English)</li>
                      <li>Time Duration: <strong style={{ color: 'var(--text-main)' }}>24 Minutes Total</strong> per drill</li>
                      <li>Section Structure: <strong style={{ color: 'var(--text-main)' }}>40 Questions (2x 20-Q subsections)</strong></li>
                      <li>Answer Verification: <strong style={{ color: '#059669' }}>Green Tick Key Grounded</strong></li>
                    </ul>
                  </div>
                </div>

                {/* Interactive Question Inspector by Section */}
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>
                    Inspect Questions by Subsection ({parsedMockData.sections.length} Subsections):
                  </div>

                  {/* Subsection Pills */}
                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                      overflowX: 'auto',
                      paddingBottom: 8,
                      marginBottom: 12
                    }}
                  >
                    {parsedMockData.sections.map((secName, idx) => (
                      <button
                        key={secName}
                        onClick={() => setPreviewSectionIndex(idx)}
                        style={{
                          whiteSpace: 'nowrap',
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          background: previewSectionIndex === idx ? 'var(--primary)' : '#f1f5f9',
                          color: previewSectionIndex === idx ? '#fff' : 'var(--text-muted)'
                        }}
                      >
                        {secName}
                      </button>
                    ))}
                  </div>

                  {/* Section Questions Preview Box */}
                  <div
                    style={{
                      maxHeight: 220,
                      overflowY: 'auto',
                      background: '#f8fafc',
                      borderRadius: 12,
                      padding: 14,
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    {parsedMockData.questions
                      .filter((q) => q.section === parsedMockData.sections[previewSectionIndex])
                      .map((q) => (
                        <div
                          key={q.id}
                          style={{
                            padding: '10px 0',
                            borderBottom: '1px solid var(--border-subtle)'
                          }}
                        >
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.82rem', marginBottom: 6 }}>
                            Q{q.localQuestionNumber || q.questionNumber}. {q.text}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 6, fontSize: '0.76rem' }}>
                            {q.options.map((opt, optIdx) => {
                              const isCorrect = optIdx === q.correctOptionIndex;
                              return (
                                <div
                                  key={optIdx}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    background: isCorrect ? 'rgba(5, 150, 105, 0.12)' : '#ffffff',
                                    border: isCorrect ? '1px solid rgba(5, 150, 105, 0.3)' : '1px solid var(--border-subtle)',
                                    color: isCorrect ? '#059669' : 'var(--text-muted)',
                                    fontWeight: isCorrect ? 700 : 400,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6
                                  }}
                                >
                                  {isCorrect ? <Check size={12} color="#059669" /> : <span>{optIdx + 1}.</span>}
                                  <span>{opt}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Redundancy & Anti-Duplicate Warning */}
                {parsedMockData.redundancy?.isDuplicate && (
                  <div
                    style={{
                      padding: '16px 20px',
                      borderRadius: 14,
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.25)',
                      color: '#dc2626',
                      marginBottom: 16
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.92rem' }}>
                      <AlertCircle size={18} color="#dc2626" />
                      <span>Redundancy Warning: Duplicate Mock Test Detected!</span>
                    </div>

                    <p style={{ margin: '6px 0 10px', fontSize: '0.84rem', color: '#991b1b', lineHeight: 1.5 }}>
                      {parsedMockData.redundancy.reason}
                    </p>

                    <div style={{ padding: '10px 14px', borderRadius: 8, background: '#ffffff', border: '1px solid var(--border-subtle)', marginBottom: 12, fontSize: '0.8rem' }}>
                      <div style={{ color: 'var(--text-muted)' }}>Existing Live Mock: <strong style={{ color: 'var(--text-main)' }}>{parsedMockData.redundancy.existingMock?.title}</strong></div>
                      <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>Category: <strong style={{ color: '#0284c7' }}>{parsedMockData.redundancy.existingMock?.category}</strong> | Total Questions: <strong>{parsedMockData.redundancy.existingMock?.totalQuestions}</strong></div>
                    </div>

                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: '0.82rem', color: 'var(--text-main)', cursor: 'pointer', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      <input
                        type="checkbox"
                        checked={allowOverwrite}
                        onChange={(e) => setAllowOverwrite(e.target.checked)}
                        style={{ marginTop: 2, cursor: 'pointer' }}
                      />
                      <span>
                        <strong>I understand. Overwrite &amp; update the existing live mock test</strong> instead of creating a redundant duplicate.
                      </span>
                    </label>
                  </div>
                )}

                {/* Final Publish Buttons */}
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    onClick={() => {
                      setParsedMockData(null);
                      setPdfFile(null);
                    }}
                    className="btn btn-soft"
                    style={{ flex: 1 }}
                  >
                    Upload Different PDF
                  </button>

                  <button
                    onClick={handlePublishMocks}
                    disabled={publishingMocks}
                    className="btn btn-primary"
                    style={{
                      flex: 2,
                      padding: 14,
                      fontWeight: 800,
                      background: 'linear-gradient(135deg, #059669, #047857)',
                      boxShadow: '0 4px 16px rgba(5, 150, 105, 0.3)',
                      gap: 8,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {publishingMocks ? (
                      <>
                        <RefreshCw size={18} className="animate-spin" />
                        <span>Creating Full + 5 Sectional Mocks...</span>
                      </>
                    ) : (
                      <>
                        <CheckSquare size={18} />
                        <span>Publish Full Mock (120 min) + 5 Sectional Mocks (24 min)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
