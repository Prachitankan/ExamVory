'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Edit3,
  Save,
  RefreshCw,
  Search,
  ShieldCheck,
  PlayCircle,
  Lock,
  CheckCheck,
  Filter,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  BookOpen
} from 'lucide-react';
import { fetchApi } from '../utils/api';
import { ALL_EXAM_CATEGORIES } from '../utils/categories';
import { renderFormattedText } from '../utils/formatText';

const PAGE_SIZE = 25;

export default function MockReviewModal({ mockId, onClose, onMockUpdated, onMockDeleted }) {
  const [loading, setLoading] = useState(true);
  const [mock, setMock] = useState(null);
  const [modalMsg, setModalMsg] = useState({ text: '', type: '' });

  // Filters & Pagination
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [flagFilter, setFlagFilter] = useState('ALL'); // 'ALL' | 'FLAGGED'
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  // Metadata Edit State
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaForm, setMetaForm] = useState({
    title: '',
    category: '',
    customCategory: '',
    examYear: 2026,
    examDate: '',
    shift: '',
    durationMinutes: 60,
    correctMarks: 2,
    incorrectMarks: 0.5,
    isPYQ: false
  });
  const [savingMeta, setSavingMeta] = useState(false);

  // Question Edit / Delete State
  const [editingQId, setEditingQId] = useState(null);
  const [qForm, setQForm] = useState(null);
  const [savingQId, setSavingQId] = useState(null);
  const [confirmDeleteQId, setConfirmDeleteQId] = useState(null);
  const [deletingQId, setDeletingQId] = useState(null);

  // Mock Approve / Unpublish / Delete State
  const [approvingMock, setApprovingMock] = useState(false);
  const [unpublishingMock, setUnpublishingMock] = useState(false);
  const [confirmDeleteMock, setConfirmDeleteMock] = useState(false);
  const [deletingMock, setDeletingMock] = useState(false);

  useEffect(() => {
    if (mockId) {
      loadMockForReview();
    }
  }, [mockId]);

  const loadMockForReview = async () => {
    setLoading(true);
    setModalMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mockId}/review`);
      if (res && res.mock) {
        setMock(res.mock);
        const isKnownCat = ALL_EXAM_CATEGORIES.some(
          c => c.name.toLowerCase() === (res.mock.category || '').toLowerCase()
        );
        setMetaForm({
          title: res.mock.title || '',
          category: isKnownCat ? res.mock.category : '__CUSTOM__',
          customCategory: isKnownCat ? '' : (res.mock.category || ''),
          examYear: res.mock.examYear || new Date().getFullYear(),
          examDate: res.mock.examDate || '',
          shift: res.mock.shift || 'Shift 1',
          durationMinutes: res.mock.durationMinutes || 60,
          correctMarks: res.mock.markingScheme?.correct ?? 1,
          incorrectMarks: Math.abs(res.mock.markingScheme?.incorrect ?? 0.25),
          isPYQ: Boolean(res.mock.isPYQ)
        });
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to load mock questions: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Filtered Questions
  const filteredQuestions = useMemo(() => {
    const list = mock?.questions || [];
    return list.filter(q => {
      if (sectionFilter !== 'ALL' && (q.section || q.subject) !== sectionFilter) return false;
      if (flagFilter === 'FLAGGED' && (!q.qualityFlags || q.qualityFlags.length === 0)) return false;
      if (searchQ.trim()) {
        const s = searchQ.toLowerCase().trim();
        const numMatch = String(q.questionNumber) === s;
        const textMatch = String(q.en?.text || q.text || '').toLowerCase().includes(s);
        const hiMatch = String(q.hi?.text || '').toLowerCase().includes(s);
        const optsMatch = (q.en?.options || q.options || []).some(o => String(o).toLowerCase().includes(s));
        return numMatch || textMatch || hiMatch || optsMatch;
      }
      return true;
    });
  }, [mock, sectionFilter, flagFilter, searchQ]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const displayedQuestions = showAll
    ? filteredQuestions
    : filteredQuestions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [sectionFilter, flagFilter, searchQ]);

  // Save Mock Metadata
  const handleSaveMetadata = async (e) => {
    e.preventDefault();
    if (!mock) return;
    const resolvedCategory =
      metaForm.category === '__CUSTOM__' ? metaForm.customCategory.trim() : metaForm.category;

    if (!resolvedCategory) {
      setModalMsg({ text: 'Please specify a valid Target Exam Category.', type: 'error' });
      return;
    }

    setSavingMeta(true);
    setModalMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: metaForm.title.trim(),
          category: resolvedCategory,
          targetCategories: [resolvedCategory],
          examYear: Number(metaForm.examYear) || new Date().getFullYear(),
          examDate: metaForm.examDate.trim(),
          shift: metaForm.shift.trim(),
          durationMinutes: Number(metaForm.durationMinutes) || 60,
          markingScheme: {
            correct: Number(metaForm.correctMarks) || 1,
            incorrect: -Math.abs(Number(metaForm.incorrectMarks) || 0)
          },
          isPYQ: Boolean(metaForm.isPYQ)
        })
      });

      if (res && res.mock) {
        setMock(prev => ({
          ...prev,
          ...res.mock,
          questions: prev.questions
        }));
        setEditingMeta(false);
        setModalMsg({ text: 'Mock details and Target Exam Category updated.', type: 'success' });
        if (onMockUpdated) onMockUpdated();
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to update details: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSavingMeta(false);
    }
  };

  // Start Editing a Question
  const startEditQuestion = (q) => {
    const enOpts = q.en?.options || q.options || ['', '', '', ''];
    const hiOpts = q.hi?.options || enOpts;
    setEditingQId(q.id);
    setConfirmDeleteQId(null);
    setQForm({
      enText: q.en?.text || q.text || '',
      hiText: q.hi?.text || '',
      passage: q.passage || q.en?.passage || '',
      enOptions: [0, 1, 2, 3].map(i => String(enOpts[i] ?? '')),
      hiOptions: [0, 1, 2, 3].map(i => String(hiOpts[i] ?? enOpts[i] ?? '')),
      correctOptionIndex: q.correctOptionIndex !== undefined ? Number(q.correctOptionIndex) : 0,
      enExplanation: q.en?.explanation || q.explanation || '',
      section: q.section || q.subject || 'General',
      subject: q.subject || q.section || 'General'
    });
  };

  // Quick 1-click Answer Key Change
  const handleQuickAnswerChange = async (q, newOptionIdx) => {
    if (!mock || Number(q.correctOptionIndex) === newOptionIdx) return;
    setSavingQId(q.id);
    setModalMsg({ text: '', type: '' });

    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/questions/${encodeURIComponent(q.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ correctOptionIndex: newOptionIdx })
      });

      if (res && res.question) {
        setMock(prev => ({
          ...prev,
          ...res.mockSummary,
          questions: prev.questions.map(item => (item.id === q.id ? res.question : item))
        }));
        setModalMsg({
          text: `Q.${q.questionNumber} answer key updated to Option ${String.fromCharCode(65 + newOptionIdx)} (${newOptionIdx + 1}).`,
          type: 'success'
        });
        if (onMockUpdated) onMockUpdated();
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to update answer: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSavingQId(null);
    }
  };

  // Save Full Question Edits
  const handleSaveQuestion = async (qId) => {
    if (!mock || !qForm) return;
    if (!qForm.enText.trim()) {
      setModalMsg({ text: 'Question statement cannot be empty.', type: 'error' });
      return;
    }

    setSavingQId(qId);
    setModalMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/questions/${encodeURIComponent(qId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          enText: qForm.enText.trim(),
          hiText: qForm.hiText.trim() || qForm.enText.trim(),
          passage: qForm.passage.trim() || null,
          enOptions: qForm.enOptions.map(o => o.trim()),
          hiOptions: qForm.hiOptions.map((o, i) => o.trim() || qForm.enOptions[i]?.trim() || ''),
          correctOptionIndex: Number(qForm.correctOptionIndex),
          enExplanation: qForm.enExplanation.trim(),
          section: qForm.section.trim() || 'General',
          subject: qForm.subject.trim() || qForm.section.trim() || 'General'
        })
      });

      if (res && res.question) {
        setMock(prev => ({
          ...prev,
          ...res.mockSummary,
          questions: prev.questions.map(item => (item.id === qId ? res.question : item))
        }));
        setEditingQId(null);
        setQForm(null);
        setModalMsg({ text: res.message || 'Question saved successfully.', type: 'success' });
        if (onMockUpdated) onMockUpdated();
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to save question: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setSavingQId(null);
    }
  };

  // Delete Individual Question
  const handleDeleteQuestion = async (q) => {
    if (!mock) return;
    setDeletingQId(q.id);
    setModalMsg({ text: '', type: '' });

    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/questions/${encodeURIComponent(q.id)}`, {
        method: 'DELETE'
      });

      if (res && res.questions) {
        setMock(prev => ({
          ...prev,
          ...res.mockSummary,
          questions: res.questions
        }));
        setConfirmDeleteQId(null);
        if (editingQId === q.id) {
          setEditingQId(null);
          setQForm(null);
        }
        setModalMsg({ text: res.message || 'Question deleted from mock test.', type: 'success' });
        if (onMockUpdated) onMockUpdated();
      }
    } catch (err) {
      setModalMsg({ text: 'Could not delete question: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setDeletingQId(null);
    }
  };

  // Approve & Publish Complete Mock
  const handleApproveMock = async () => {
    if (!mock) return;
    setApprovingMock(true);
    setModalMsg({ text: '', type: '' });
    try {
      const resolvedCategory =
        editingMeta && metaForm.category === '__CUSTOM__'
          ? metaForm.customCategory.trim()
          : editingMeta
          ? metaForm.category
          : mock.category;

      const res = await fetchApi(`/admin/mocks/${mock.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          category: resolvedCategory,
          targetCategories: [resolvedCategory],
          title: editingMeta ? metaForm.title.trim() : mock.title
        })
      });

      if (res && res.mock) {
        setMock(prev => ({ ...prev, ...res.mock }));
        setEditingMeta(false);
        setModalMsg({
          text: `🎉 ${res.message || 'Mock verified & published to users!'}`,
          type: 'success'
        });
        if (onMockUpdated) onMockUpdated(res.message);
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to approve mock: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setApprovingMock(false);
    }
  };

  // Unpublish Mock
  const handleUnpublishMock = async () => {
    if (!mock) return;
    setUnpublishingMock(true);
    setModalMsg({ text: '', type: '' });
    try {
      const res = await fetchApi(`/admin/mocks/${mock.id}/unpublish`, { method: 'POST' });
      if (res && res.mock) {
        setMock(prev => ({ ...prev, ...res.mock }));
        setModalMsg({ text: res.message, type: 'success' });
        if (onMockUpdated) onMockUpdated(res.message);
      }
    } catch (err) {
      setModalMsg({ text: 'Failed to unpublish: ' + (err.data?.error || err.message), type: 'error' });
    } finally {
      setUnpublishingMock(false);
    }
  };

  // Delete Complete Mock
  const handleDeleteCompleteMock = async () => {
    if (!mock) return;
    setDeletingMock(true);
    try {
      await fetchApi(`/admin/mocks/${mock.id}`, { method: 'DELETE' });
      if (onMockDeleted) onMockDeleted(mock.id, mock.title);
      onClose();
    } catch (err) {
      setModalMsg({ text: 'Failed to delete mock: ' + (err.data?.error || err.message), type: 'error' });
      setDeletingMock(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(8px)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        padding: '16px'
      }}
    >
      <div
        className="clay-card"
        style={{
          background: '#f8fafc',
          borderRadius: 20,
          maxWidth: 1180,
          width: '100%',
          height: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.45)',
          border: '1px solid #cbd5e1'
        }}
      >
        {/* TOP STICKY HEADER */}
        <div
          style={{
            background: '#ffffff',
            borderBottom: '1px solid var(--border-subtle)',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 260, flex: 1 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: mock?.isPublished ? 'rgba(5, 150, 105, 0.1)' : 'rgba(217, 119, 6, 0.12)',
                color: mock?.isPublished ? '#059669' : '#d97706',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0
              }}
            >
              <ShieldCheck size={22} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: mock?.isPublished ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.16)',
                    color: mock?.isPublished ? '#047857' : '#b45309'
                  }}
                >
                  {mock?.isPublished ? '✓ PUBLISHED LIVE' : '🛡️ PENDING ADMIN VERIFICATION'}
                </span>
                {mock?.category && (
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4f46e5', background: 'rgba(79, 70, 229, 0.08)', padding: '3px 9px', borderRadius: 999 }}>
                    {mock.category}
                  </span>
                )}
              </div>

              <h2 style={{ fontSize: '1.12rem', fontWeight: 900, color: '#0f172a', margin: '4px 0 0 0', fontFamily: 'Outfit' }}>
                {loading ? 'Loading mock paper...' : (mock?.title || 'Mock Verification Studio')}
              </h2>
            </div>
          </div>

          {/* Action Buttons */}
          {!loading && mock && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setEditingMeta(prev => !prev)}
                className="btn btn-soft btn-sm"
                style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Edit3 size={14} />
                <span>{editingMeta ? 'Close Details' : 'Edit Category / Info'}</span>
              </button>

              <Link
                href={`/test/${mock.id}`}
                target="_blank"
                className="btn btn-soft btn-sm"
                style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <PlayCircle size={14} />
                <span>Preview CBT</span>
              </Link>

              <button
                type="button"
                onClick={() => setConfirmDeleteMock(true)}
                className="btn btn-soft btn-sm"
                style={{ color: '#dc2626', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Trash2 size={14} />
                <span>Delete Mock</span>
              </button>

              {!mock.isPublished ? (
                <button
                  type="button"
                  onClick={handleApproveMock}
                  disabled={approvingMock}
                  className="btn btn-primary btn-sm"
                  style={{
                    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                    borderColor: '#059669',
                    fontWeight: 800,
                    padding: '8px 16px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  {approvingMock ? <RefreshCw size={14} className="animate-spin" /> : <CheckCheck size={15} />}
                  <span>Approve &amp; Publish to Category</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUnpublishMock}
                  disabled={unpublishingMock}
                  className="btn btn-soft btn-sm"
                  style={{ color: '#d97706', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <PauseCircle size={14} />
                  <span>Unpublish</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#475569' }}
                title="Close Review Studio"
              >
                <X size={18} />
              </button>
            </div>
          )}

          {loading && (
            <button
              type="button"
              onClick={onClose}
              style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, width: 34, height: 34, display: 'grid', placeItems: 'center', cursor: 'pointer', color: '#475569' }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Delete Whole Mock Inline Confirmation Banner */}
        {confirmDeleteMock && mock && (
          <div
            style={{
              background: '#fef2f2',
              borderBottom: '1px solid #fecaca',
              padding: '12px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c', fontWeight: 700, fontSize: '0.86rem' }}>
              <AlertTriangle size={18} />
              <span>Delete complete mock test &quot;{mock.title}&quot; and all its {mock.totalQuestions} questions? This cannot be undone.</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setConfirmDeleteMock(false)}
                disabled={deletingMock}
                className="btn btn-soft btn-sm"
                style={{ fontWeight: 700 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCompleteMock}
                disabled={deletingMock}
                className="btn btn-primary btn-sm"
                style={{ background: '#dc2626', borderColor: '#dc2626', fontWeight: 800 }}
              >
                {deletingMock ? 'Deleting...' : 'Confirm Delete Complete Mock'}
              </button>
            </div>
          </div>
        )}

        {/* MODAL BODY SCROLL AREA */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px 32px' }}>
          {modalMsg.text && (
            <div
              style={{
                padding: '11px 16px',
                borderRadius: 10,
                marginBottom: 16,
                fontSize: '0.85rem',
                fontWeight: 700,
                background: modalMsg.type === 'error' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                color: modalMsg.type === 'error' ? '#dc2626' : '#059669',
                border: modalMsg.type === 'error' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <span>{modalMsg.text}</span>
              <button type="button" onClick={() => setModalMsg({ text: '', type: '' })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>
                <X size={15} />
              </button>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '80px 20px', color: '#64748b' }}>
              <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 12px', color: '#4f46e5' }} />
              <div style={{ fontWeight: 700 }}>Loading all questions &amp; answer key for security inspection...</div>
            </div>
          ) : !mock ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
              Could not load mock test data.
            </div>
          ) : (
            <>
              {/* Collapsible Metadata & Target Category Editor */}
              {editingMeta && (
                <form
                  onSubmit={handleSaveMetadata}
                  style={{
                    background: '#ffffff',
                    borderRadius: 14,
                    border: '1.5px solid #c7d2fe',
                    padding: 18,
                    marginBottom: 18
                  }}
                >
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', marginBottom: 12 }}>
                    Edit Mock Metadata &amp; Publishing Exam Category
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 }}>
                    <div style={{ gridColumn: 'span 2' }}>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                        Mock Title
                      </label>
                      <input
                        type="text"
                        value={metaForm.title}
                        onChange={(e) => setMetaForm({ ...metaForm, title: e.target.value })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 600 }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                        Target Exam Category (Users see here after Approval)
                      </label>
                      <select
                        value={metaForm.category}
                        onChange={(e) => setMetaForm({ ...metaForm, category: e.target.value })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 600, background: '#fff' }}
                      >
                        {ALL_EXAM_CATEGORIES.map(c => (
                          <option key={c.id} value={c.name}>
                            [{c.group}] {c.name}
                          </option>
                        ))}
                        <option value="__CUSTOM__">Custom Category Name...</option>
                      </select>
                    </div>

                    {metaForm.category === '__CUSTOM__' && (
                      <div>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                          Custom Category Name
                        </label>
                        <input
                          type="text"
                          value={metaForm.customCategory}
                          onChange={(e) => setMetaForm({ ...metaForm, customCategory: e.target.value })}
                          placeholder="e.g. SSC CGL 2026 Tier-1"
                          style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 600 }}
                        />
                      </div>
                    )}

                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                        Duration (Minutes)
                      </label>
                      <input
                        type="number"
                        value={metaForm.durationMinutes}
                        onChange={(e) => setMetaForm({ ...metaForm, durationMinutes: e.target.value })}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem', fontWeight: 600 }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                        Shift &amp; Exam Date
                      </label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          type="text"
                          value={metaForm.shift}
                          onChange={(e) => setMetaForm({ ...metaForm, shift: e.target.value })}
                          placeholder="Shift 1"
                          style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem' }}
                        />
                        <input
                          type="text"
                          value={metaForm.examDate}
                          onChange={(e) => setMetaForm({ ...metaForm, examDate: e.target.value })}
                          placeholder="Date"
                          style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem' }}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={metaForm.isPYQ}
                        onChange={(e) => setMetaForm({ ...metaForm, isPYQ: e.target.checked })}
                      />
                      <span>Authentic Previous Year Question Paper (PYQ)</span>
                    </label>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" onClick={() => setEditingMeta(false)} className="btn btn-soft btn-sm">
                        Cancel
                      </button>
                      <button type="submit" disabled={savingMeta} className="btn btn-primary btn-sm" style={{ fontWeight: 800 }}>
                        {savingMeta ? 'Saving...' : 'Save Mock Details'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Summary Strip + Question Filter Controls */}
              <div
                style={{
                  background: '#ffffff',
                  borderRadius: 14,
                  border: '1px solid var(--border-subtle)',
                  padding: '14px 18px',
                  marginBottom: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                    Total: {mock.totalQuestions} Qs
                  </span>
                  <span style={{ color: '#cbd5e1' }}>|</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#4f46e5' }}>
                    {mock.totalMarks} Marks
                  </span>
                  <span style={{ color: '#cbd5e1' }}>|</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#64748b' }}>
                    ⏱️ {mock.durationMinutes} Mins ({mock.mockType})
                  </span>

                  <button
                    type="button"
                    onClick={() => setFlagFilter(prev => (prev === 'FLAGGED' ? 'ALL' : 'FLAGGED'))}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: flagFilter === 'FLAGGED' ? '1.5px solid #d97706' : '1px solid #fde68a',
                      background: flagFilter === 'FLAGGED' ? '#d97706' : (mock.flaggedCount > 0 ? '#fef3c7' : '#ecfdf5'),
                      color: flagFilter === 'FLAGGED' ? '#ffffff' : (mock.flaggedCount > 0 ? '#b45309' : '#059669'),
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    {mock.flaggedCount > 0 ? (
                      <>
                        <AlertTriangle size={13} />
                        <span>{mock.flaggedCount} Flagged / Need Check {flagFilter === 'FLAGGED' ? '(Showing)' : ''}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={13} />
                        <span>All Qs Clean</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Search + Section Filter */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', minWidth: 220 }}>
                    <input
                      type="text"
                      placeholder="Search Q#, statement, option..."
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px 7px 32px',
                        borderRadius: 8,
                        border: '1px solid var(--border-medium)',
                        fontSize: '0.82rem'
                      }}
                    />
                    <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  </div>

                  <select
                    value={sectionFilter}
                    onChange={(e) => setSectionFilter(e.target.value)}
                    style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.82rem', fontWeight: 700, background: '#fff' }}
                  >
                    <option value="ALL">All Sections ({mock.questions?.length || 0})</option>
                    {(mock.sections || []).map(sec => (
                      <option key={sec} value={sec}>{sec}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* QUESTIONS LIST */}
              {displayedQuestions.length === 0 ? (
                <div style={{ background: '#ffffff', borderRadius: 14, padding: 40, textAlign: 'center', color: '#64748b', border: '1px solid var(--border-subtle)' }}>
                  No questions match your current filter criteria.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {displayedQuestions.map((q) => {
                    const isEditing = editingQId === q.id;
                    const isSaving = savingQId === q.id;
                    const isConfirmingDel = confirmDeleteQId === q.id;
                    const enOpts = q.en?.options || q.options || [];
                    const hiText = q.hi?.text && q.hi.text !== (q.en?.text || q.text) ? q.hi.text : '';
                    const flags = q.qualityFlags || [];

                    return (
                      <div
                        key={q.id}
                        style={{
                          background: '#ffffff',
                          borderRadius: 14,
                          border: isEditing
                            ? '2px solid #4f46e5'
                            : flags.length > 0
                            ? '1.5px solid #f59e0b'
                            : '1px solid var(--border-subtle)',
                          padding: '16px 20px',
                          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
                        }}
                      >
                        {/* Question Card Header */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ background: '#4f46e5', color: '#fff', fontWeight: 800, fontSize: '0.78rem', padding: '3px 10px', borderRadius: 6 }}>
                              Q.{q.questionNumber}
                            </span>
                            <span style={{ background: '#f1f5f9', color: '#334155', fontWeight: 700, fontSize: '0.76rem', padding: '3px 9px', borderRadius: 6 }}>
                              {q.section || q.subject}
                            </span>
                            <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                              +{q.marks ?? 1} / -{q.negativeMarks ?? 0.25}
                            </span>
                            {flags.map((flag, fi) => (
                              <span
                                key={fi}
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  color: '#b45309',
                                  background: '#fef3c7',
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                              >
                                <AlertTriangle size={12} />
                                {flag}
                              </span>
                            ))}
                          </div>

                          {/* Card Actions */}
                          {!isEditing && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => startEditQuestion(q)}
                                className="btn btn-soft btn-sm"
                                style={{ padding: '5px 12px', fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                              >
                                <Edit3 size={13} />
                                <span>Edit Q &amp; Answer</span>
                              </button>

                              {!isConfirmingDel ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQId(q.id)}
                                  className="btn btn-soft btn-sm"
                                  style={{ padding: '5px 10px', fontSize: '0.78rem', fontWeight: 700, color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  <Trash2 size={13} />
                                  <span>Delete</span>
                                </button>
                              ) : (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fef2f2', padding: '3px 8px', borderRadius: 8, border: '1px solid #fecaca' }}>
                                  <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#b91c1c' }}>Delete Q.{q.questionNumber}?</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(q)}
                                    disabled={deletingQId === q.id}
                                    style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 5, padding: '3px 8px', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}
                                  >
                                    {deletingQId === q.id ? '...' : 'Yes'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteQId(null)}
                                    style={{ background: '#e2e8f0', color: '#334155', border: 'none', borderRadius: 5, padding: '3px 8px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    No
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* VIEW MODE vs EDIT MODE */}
                        {isEditing && qForm ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                              <div>
                                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                  Section Name
                                </label>
                                <input
                                  type="text"
                                  value={qForm.section}
                                  onChange={(e) => setQForm({ ...qForm, section: e.target.value })}
                                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.82rem' }}
                                />
                              </div>

                              <div>
                                <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                  Correct Answer Key
                                </label>
                                <select
                                  value={qForm.correctOptionIndex}
                                  onChange={(e) => setQForm({ ...qForm, correctOptionIndex: Number(e.target.value) })}
                                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1.5px solid #059669', fontSize: '0.84rem', fontWeight: 800, color: '#059669', background: '#ecfdf5' }}
                                >
                                  <option value={0}>Option A (1)</option>
                                  <option value={1}>Option B (2)</option>
                                  <option value={2}>Option C (3)</option>
                                  <option value={3}>Option D (4)</option>
                                </select>
                              </div>
                            </div>

                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                Comprehension / Passage (Optional)
                              </label>
                              <textarea
                                rows={2}
                                value={qForm.passage}
                                onChange={(e) => setQForm({ ...qForm, passage: e.target.value })}
                                placeholder="Leave blank if not a passage question"
                                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.82rem' }}
                              />
                            </div>

                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                Question Statement (English / Primary)
                              </label>
                              <textarea
                                rows={3}
                                value={qForm.enText}
                                onChange={(e) => setQForm({ ...qForm, enText: e.target.value })}
                                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.86rem', fontWeight: 600 }}
                              />
                            </div>

                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                Question Statement (Hindi - Optional / Bilingual)
                              </label>
                              <textarea
                                rows={2}
                                value={qForm.hiText}
                                onChange={(e) => setQForm({ ...qForm, hiText: e.target.value })}
                                placeholder="Same as English if left unchanged"
                                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.84rem' }}
                              />
                            </div>

                            {/* Options A-D */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                              {[0, 1, 2, 3].map(idx => {
                                const isAns = Number(qForm.correctOptionIndex) === idx;
                                return (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: 10,
                                      borderRadius: 10,
                                      border: isAns ? '1.5px solid #059669' : '1px solid var(--border-medium)',
                                      background: isAns ? 'rgba(16, 185, 129, 0.05)' : '#f8fafc'
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                      <label style={{ fontSize: '0.74rem', fontWeight: 800, color: isAns ? '#059669' : '#475569' }}>
                                        Option {String.fromCharCode(65 + idx)} ({idx + 1})
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => setQForm({ ...qForm, correctOptionIndex: idx })}
                                        style={{
                                          fontSize: '0.7rem',
                                          fontWeight: 800,
                                          padding: '2px 8px',
                                          borderRadius: 999,
                                          border: 'none',
                                          cursor: 'pointer',
                                          background: isAns ? '#059669' : '#e2e8f0',
                                          color: isAns ? '#fff' : '#475569'
                                        }}
                                      >
                                        {isAns ? '✓ Correct Key' : 'Set Correct'}
                                      </button>
                                    </div>
                                    <input
                                      type="text"
                                      value={qForm.enOptions[idx] || ''}
                                      onChange={(e) => {
                                        const nextOpts = [...qForm.enOptions];
                                        nextOpts[idx] = e.target.value;
                                        setQForm({ ...qForm, enOptions: nextOpts });
                                      }}
                                      style={{ width: '100%', padding: '7px 9px', borderRadius: 6, border: '1px solid var(--border-subtle)', fontSize: '0.84rem', background: '#fff' }}
                                    />
                                  </div>
                                );
                              })}
                            </div>

                            <div>
                              <label style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                                Answer Explanation / Solution (Shown in Candidate Review)
                              </label>
                              <textarea
                                rows={2}
                                value={qForm.enExplanation}
                                onChange={(e) => setQForm({ ...qForm, enExplanation: e.target.value })}
                                placeholder="Add step-by-step solution or note..."
                                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-medium)', fontSize: '0.82rem' }}
                              />
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingQId(null);
                                  setQForm(null);
                                }}
                                disabled={isSaving}
                                className="btn btn-soft btn-sm"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveQuestion(q.id)}
                                disabled={isSaving}
                                className="btn btn-primary btn-sm"
                                style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              >
                                {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            {q.passage && (
                              <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: 8, fontSize: '0.8rem', color: '#475569', marginBottom: 8, borderLeft: '3px solid #94a3b8' }}>
                                <strong>Passage:</strong> {q.passage}
                              </div>
                            )}

                            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', lineHeight: 1.55, whiteSpace: 'pre-line', marginBottom: hiText ? 6 : 12 }}>
                              {renderFormattedText(q.en?.text || q.hi?.text || q.text)}
                            </div>

                            {hiText && (
                              <div style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.5, whiteSpace: 'pre-line', marginBottom: 12, paddingLeft: 10, borderLeft: '2px solid #cbd5e1' }}>
                                {renderFormattedText(hiText)}
                              </div>
                            )}

                            {/* 4 Options Display */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8, marginBottom: 10 }}>
                              {[0, 1, 2, 3].map(idx => {
                                const optVal = enOpts[idx] ?? '';
                                const isCorrect = Number(q.correctOptionIndex) === idx;
                                return (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: '8px 12px',
                                      borderRadius: 8,
                                      fontSize: '0.83rem',
                                      fontWeight: isCorrect ? 800 : 500,
                                      border: isCorrect ? '1.5px solid #059669' : '1px solid #e2e8f0',
                                      background: isCorrect ? 'rgba(16, 185, 129, 0.08)' : '#f8fafc',
                                      color: isCorrect ? '#065f46' : '#1e293b',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 8
                                    }}
                                  >
                                    <span>
                                      <strong style={{ marginRight: 6 }}>{String.fromCharCode(65 + idx)} ({idx + 1}).</strong>
                                      {optVal || <em style={{ color: '#dc2626' }}>Empty</em>}
                                    </span>
                                    {isCorrect && (
                                      <span style={{ fontSize: '0.7rem', background: '#059669', color: '#fff', padding: '2px 7px', borderRadius: 999, flexShrink: 0 }}>
                                        ✓ Correct
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Quick 1-Click Answer Review Bar */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 8, borderTop: '1px dashed #e2e8f0' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                                  Answer Key Review:
                                </span>
                                {[0, 1, 2, 3].map(idx => {
                                  const isSelected = Number(q.correctOptionIndex) === idx;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleQuickAnswerChange(q, idx)}
                                      style={{
                                        padding: '3px 10px',
                                        borderRadius: 6,
                                        border: isSelected ? '1px solid #059669' : '1px solid #cbd5e1',
                                        background: isSelected ? '#059669' : '#ffffff',
                                        color: isSelected ? '#ffffff' : '#334155',
                                        fontSize: '0.74rem',
                                        fontWeight: 800,
                                        cursor: isSaving ? 'wait' : 'pointer'
                                      }}
                                    >
                                      {String.fromCharCode(65 + idx)} ({idx + 1})
                                    </button>
                                  );
                                })}
                              </div>

                              {(q.en?.explanation || q.explanation) && (
                                <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                                  💡 Explanation included
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination Controls */}
              {filteredQuestions.length > PAGE_SIZE && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 20, padding: '12px 16px', background: '#ffffff', borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 700 }}>
                    {showAll
                      ? `Showing all ${filteredQuestions.length} filtered questions`
                      : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredQuestions.length)} of ${filteredQuestions.length} questions`}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setShowAll(prev => !prev)}
                      className="btn btn-soft btn-sm"
                      style={{ fontWeight: 700 }}
                    >
                      {showAll ? 'Paginate (25/page)' : 'Show All Questions'}
                    </button>

                    {!showAll && (
                      <>
                        <button
                          type="button"
                          disabled={page <= 1}
                          onClick={() => setPage(p => Math.max(1, p - 1))}
                          className="btn btn-soft btn-sm"
                        >
                          <ChevronLeft size={15} />
                        </button>
                        <span style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                          Page {page} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={page >= totalPages}
                          onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                          className="btn btn-soft btn-sm"
                        >
                          <ChevronRight size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
