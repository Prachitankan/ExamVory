'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  FileText,
  ExternalLink,
  Trash2,
  Edit2,
  Save,
  RotateCcw,
  Search,
  Eye,
  Layers,
  GitMerge,
  Undo2
} from 'lucide-react';
import { fetchApi } from '../utils/api';
import { renderFormattedText, stripOptionNumberPrefix } from '../utils/formatText';

export default function SubmissionVerifyModal({
  submission,
  preview,
  loadingPreview,
  approving,
  rejecting,
  onClose,
  onApprove,
  onReject,
  onOpenPdf,
  onPreviewUpdate,
  onSwitchShift
}) {
  const [selectedSection, setSelectedSection] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingKey, setEditingKey] = useState(null);
  const [draft, setDraft] = useState(null);
  const [savingKey, setSavingKey] = useState(null);
  const [saveNotice, setSaveNotice] = useState(null); // { type: 'success'|'error', text: string }
  const [createFullMock, setCreateFullMock] = useState(true);
  const [createSectionals, setCreateSectionals] = useState(true);
  const [sectionalGroups, setSectionalGroups] = useState([]);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeSelectionIds, setMergeSelectionIds] = useState([]);
  const [builderNotice, setBuilderNotice] = useState(null);
  const questionCardRefs = useRef({});
  const questionsContainerRef = useRef(null);
  const groupIdCounterRef = useRef(1);

  const allQuestions = useMemo(() => {
    if (!preview || preview.error) return [];
    if (Array.isArray(preview.questions)) return preview.questions;
    if (Array.isArray(preview.sampleQuestions)) return preview.sampleQuestions;
    return [];
  }, [preview]);

  const sectionsWithCounts = useMemo(() => {
    if (Array.isArray(preview?.sectionsWithCounts) && preview.sectionsWithCounts.length > 0) {
      return preview.sectionsWithCounts;
    }
    const order = Array.isArray(preview?.sections) ? preview.sections : [];
    const map = new Map();
    order.forEach((sec) => {
      if (sec && !map.has(sec)) map.set(sec, { name: sec, count: 0, editedCount: 0 });
    });
    allQuestions.forEach((q) => {
      const name = q.section || 'General';
      if (!map.has(name)) map.set(name, { name, count: 0, editedCount: 0 });
      const entry = map.get(name);
      entry.count += 1;
      if (q.isEdited) entry.editedCount += 1;
    });
    return Array.from(map.values());
  }, [preview, allQuestions]);

  const sectionNamesKey = useMemo(
    () => sectionsWithCounts.map((s) => s.name).join('\u0001'),
    [sectionsWithCounts]
  );

  const sectionCountMap = useMemo(() => {
    const map = {};
    sectionsWithCounts.forEach((s) => {
      map[s.name] = s.count;
    });
    return map;
  }, [sectionsWithCounts]);

  const makeInitialSectionalGroups = (sections) =>
    sections.map((sec) => ({
      id: `sg_${groupIdCounterRef.current++}`,
      name: sec.name,
      sourceSections: [sec.name],
      selected: true
    }));

  // Reset local section/editor state when switching to a different submission or shift
  useEffect(() => {
    setSelectedSection('ALL');
    setSearchQuery('');
    setEditingKey(null);
    setDraft(null);
    setSaveNotice(null);
    setCreateFullMock(true);
    setCreateSectionals(true);
    setMergeMode(false);
    setMergeSelectionIds([]);
    setBuilderNotice(null);
  }, [submission?.id, preview?.activeShiftIndex]);

  // Initialize sectional builder rows only when the submission/shift section list changes
  useEffect(() => {
    if (!sectionNamesKey) {
      setSectionalGroups([]);
      return;
    }
    setSectionalGroups(makeInitialSectionalGroups(sectionsWithCounts));
    setMergeMode(false);
    setMergeSelectionIds([]);
    setBuilderNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submission?.id, preview?.activeShiftIndex, sectionNamesKey]);

  const selectedSectionalGroups = useMemo(
    () => (createSectionals ? sectionalGroups.filter((g) => g.selected) : []),
    [createSectionals, sectionalGroups]
  );

  const isSectionalPlanCustomized = useMemo(() => {
    if (sectionalGroups.length !== sectionsWithCounts.length) return true;
    return sectionalGroups.some(
      (g, idx) =>
        !g.selected ||
        g.sourceSections.length !== 1 ||
        g.sourceSections[0] !== sectionsWithCounts[idx]?.name ||
        g.name.trim() !== sectionsWithCounts[idx]?.name
    );
  }, [sectionalGroups, sectionsWithCounts]);

  const getGroupQuestionCount = (group) =>
    group.sourceSections.reduce((sum, src) => sum + (sectionCountMap[src] || 0), 0);

  const handleToggleGroupSelected = (groupId) => {
    setSectionalGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, selected: !g.selected } : g))
    );
    setBuilderNotice(null);
  };

  const handleRenameGroup = (groupId, nextName) => {
    setSectionalGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, name: nextName } : g))
    );
  };

  const handleToggleMergePick = (groupId) => {
    setMergeSelectionIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    );
  };

  const handleMergeSelectedGroups = () => {
    if (mergeSelectionIds.length < 2) {
      setBuilderNotice('Select at least 2 sections to merge into one sectional test.');
      return;
    }
    const pickSet = new Set(mergeSelectionIds);
    const toMerge = sectionalGroups.filter((g) => pickSet.has(g.id));
    if (toMerge.length < 2) return;

    const mergedSources = [];
    const seen = new Set();
    toMerge.forEach((g) => {
      g.sourceSections.forEach((s) => {
        if (!seen.has(s)) {
          seen.add(s);
          mergedSources.push(s);
        }
      });
    });

    const defaultMergedName = toMerge
      .map((g) => g.name.trim() || g.sourceSections.join(' + '))
      .join(' + ')
      .slice(0, 120);

    const firstIdx = sectionalGroups.findIndex((g) => pickSet.has(g.id));
    const mergedRow = {
      id: `sg_${groupIdCounterRef.current++}`,
      name: defaultMergedName,
      sourceSections: mergedSources,
      selected: true
    };

    const next = [];
    sectionalGroups.forEach((g, idx) => {
      if (idx === firstIdx) {
        next.push(mergedRow);
      } else if (!pickSet.has(g.id)) {
        next.push(g);
      }
    });

    setSectionalGroups(next);
    setMergeMode(false);
    setMergeSelectionIds([]);
    setBuilderNotice(`Merged ${toMerge.length} sections into "${defaultMergedName}" (sectional tests only — Full Mock unchanged).`);
  };

  const handleUnmergeGroup = (groupId) => {
    const target = sectionalGroups.find((g) => g.id === groupId);
    if (!target || target.sourceSections.length <= 1) return;
    const restoredRows = target.sourceSections.map((src) => ({
      id: `sg_${groupIdCounterRef.current++}`,
      name: src,
      sourceSections: [src],
      selected: target.selected
    }));
    const next = [];
    sectionalGroups.forEach((g) => {
      if (g.id === groupId) next.push(...restoredRows);
      else next.push(g);
    });
    setSectionalGroups(next);
    setBuilderNotice(`Split "${target.name}" back into ${restoredRows.length} separate sections.`);
  };

  const handleResetSectionalBuilder = () => {
    setSectionalGroups(makeInitialSectionalGroups(sectionsWithCounts));
    setMergeMode(false);
    setMergeSelectionIds([]);
    setBuilderNotice('Reset sectional test list back to original detected sections.');
  };

  const canApproveMocks =
    !approving &&
    !loadingPreview &&
    !preview?.error &&
    !mergeMode &&
    (createFullMock || selectedSectionalGroups.length > 0) &&
    (!createSectionals || selectedSectionalGroups.length > 0);

  const approveButtonLabel = (() => {
    if (approving) return 'Publishing Mocks...';
    if (!createFullMock && !createSectionals) return 'Select Mock Output';
    if (createSectionals && selectedSectionalGroups.length === 0) return 'Select Section(s)';
    if (createFullMock && createSectionals) {
      return `Approve (1 Full + ${selectedSectionalGroups.length} Sec)`;
    }
    if (createFullMock) return 'Approve Full Mock Only';
    return `Approve ${selectedSectionalGroups.length} Sectional${selectedSectionalGroups.length === 1 ? '' : 's'}`;
  })();

  const handleConfirmApprove = () => {
    if (!canApproveMocks) return;
    const payload = {
      createFullMock,
      createSectionals,
      ...(createSectionals
        ? {
            sectionalPlan: selectedSectionalGroups.map((g) => ({
              name: g.name.trim() || g.sourceSections.join(' + '),
              sourceSections: g.sourceSections
            }))
          }
        : {})
    };
    onApprove(submission.id, payload);
  };

  const sectionFilteredQuestions = useMemo(() => {
    if (selectedSection === 'ALL') return allQuestions;
    return allQuestions.filter((q) => (q.section || 'General') === selectedSection);
  }, [allQuestions, selectedSection]);

  const visibleQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sectionFilteredQuestions;
    return sectionFilteredQuestions.filter((item) => {
      const stmt = String(item.statementOnly || item.text || '').toLowerCase();
      const passage = String(item.passage || '').toLowerCase();
      const opts = Array.isArray(item.options) ? item.options.join(' ').toLowerCase() : '';
      const qNum = String(item.questionNumber || '');
      return stmt.includes(q) || passage.includes(q) || opts.includes(q) || qNum === q || `q${qNum}` === q;
    });
  }, [sectionFilteredQuestions, searchQuery]);

  const totalEditedCount = useMemo(() => {
    if (typeof preview?.editedCount === 'number') return preview.editedCount;
    return allQuestions.filter((q) => q.isEdited).length;
  }, [preview, allQuestions]);

  const handleSelectSection = (secName) => {
    setSelectedSection(secName);
    setEditingKey(null);
    setDraft(null);
    setSaveNotice(null);
    if (questionsContainerRef.current) {
      questionsContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToQuestion = (editKey) => {
    const el = questionCardRefs.current[editKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const startEdit = (q) => {
    const opts = Array.isArray(q.options) && q.options.length > 0 ? [...q.options] : ['', '', '', ''];
    while (opts.length < 4) opts.push('');
    setSaveNotice(null);
    setEditingKey(q.editKey);
    setDraft({
      statementOnly: String(q.statementOnly ?? q.text ?? ''),
      passage: String(q.passage ?? ''),
      options: opts.slice(0, 4),
      correctOptionIndex:
        Number.isInteger(Number(q.correctOptionIndex)) && Number(q.correctOptionIndex) >= 0 && Number(q.correctOptionIndex) < 4
          ? Number(q.correctOptionIndex)
          : 0
    });
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setDraft(null);
    setSaveNotice(null);
  };

  const handleSaveEdit = async (q) => {
    if (!draft || !submission?.id || !q.editKey) return;
    const cleanStatement = draft.statementOnly.trim();
    const cleanOptions = draft.options.map((o) => String(o ?? '').trim());

    if (!cleanStatement) {
      setSaveNotice({ type: 'error', text: 'Question text cannot be empty.' });
      return;
    }
    if (cleanOptions.some((o) => !o)) {
      setSaveNotice({ type: 'error', text: 'All 4 options must be filled in before saving.' });
      return;
    }

    setSavingKey(q.editKey);
    setSaveNotice(null);
    try {
      const res = await fetchApi(`/submissions/${submission.id}/questions/${encodeURIComponent(q.editKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          statementOnly: cleanStatement,
          passage: draft.passage.trim() || null,
          options: cleanOptions,
          correctOptionIndex: draft.correctOptionIndex
        })
      });

      const updatedQuestions = allQuestions.map((item) => {
        if (item.editKey !== q.editKey) return item;
        const nextPassage = draft.passage.trim() || null;
        const nextText = nextPassage
          ? `Comprehension / Passage:\n${nextPassage}\n\nQuestion:\n${cleanStatement}`
          : cleanStatement;
        return {
          ...item,
          statementOnly: cleanStatement,
          passage: nextPassage,
          text: nextText,
          options: cleanOptions,
          correctOptionIndex: draft.correctOptionIndex,
          correctOptionText: cleanOptions[draft.correctOptionIndex] ?? '',
          isEdited: true
        };
      });

      const nextPreview = {
        ...preview,
        editedCount: res.editedCount ?? totalEditedCount + (q.isEdited ? 0 : 1),
        questions: updatedQuestions,
        sectionsWithCounts: sectionsWithCounts.map((sec) => ({
          ...sec,
          editedCount: updatedQuestions.filter((item) => (item.section || 'General') === sec.name && item.isEdited).length
        }))
      };

      onPreviewUpdate(nextPreview);
      setEditingKey(null);
      setDraft(null);
      setSaveNotice({
        type: 'success',
        text: `Question ${q.questionNumber} saved! This edited version will be published when you approve.`
      });
    } catch (err) {
      setSaveNotice({ type: 'error', text: err.message || 'Failed to save question edit.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleRevertEdit = async (q) => {
    if (!submission?.id || !q.editKey) return;
    setSavingKey(q.editKey);
    setSaveNotice(null);
    try {
      await fetchApi(`/submissions/${submission.id}/questions/${encodeURIComponent(q.editKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ reset: true })
      });
      setEditingKey(null);
      setDraft(null);
      setSaveNotice({
        type: 'success',
        text: `Question ${q.questionNumber} reverted to the original parsed version.`
      });
      // Re-fetch preview to restore exact original parsed text/options
      await onSwitchShift(preview?.activeShiftIndex || 0);
    } catch (err) {
      setSaveNotice({ type: 'error', text: err.message || 'Failed to revert question.' });
    } finally {
      setSavingKey(null);
    }
  };

  if (!submission) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.68)',
        backdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        className="clay-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="verify-submission-title"
        style={{
          width: '100%',
          maxWidth: 1040,
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 22,
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          boxShadow: '0 25px 60px rgba(15, 23, 42, 0.28)',
          overflow: 'hidden'
        }}
      >
        {/* Sticky Modal Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            padding: '22px 26px 16px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#ffffff',
            flexShrink: 0
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <ShieldCheck size={22} color="#059669" />
              <h3
                id="verify-submission-title"
                style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-main)', fontWeight: 800, fontFamily: 'Outfit' }}
              >
                Verify Paper Submission
              </h3>
              {totalEditedCount > 0 && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'rgba(217, 119, 6, 0.12)',
                    color: '#b45309',
                    border: '1px solid rgba(217, 119, 6, 0.3)'
                  }}
                >
                  {totalEditedCount} Edited
                </span>
              )}
            </div>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Click any section below to inspect every question exactly as students will see it in the mock test, and edit any errors before approval.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="btn btn-soft btn-sm"
            style={{ padding: '6px 10px', borderRadius: 8, color: 'var(--text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 26px', display: 'grid', gap: 16 }}>
          {/* Submission Raw Meta Strip */}
          <div
            style={{
              padding: '14px 18px',
              borderRadius: 12,
              background: '#f8fafc',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: 8,
              fontSize: '0.84rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Exam Title:</span>{' '}
                <strong style={{ color: 'var(--text-main)' }}>{submission.examTitle}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Submitted By:</span>{' '}
                <strong style={{ color: '#0284c7' }}>{submission.submittedBy || 'Anonymous'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {submission.submissionType === 'PDF' ? (
                <>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Uploaded PDF:</span>
                  <button
                    type="button"
                    onClick={() => onOpenPdf(submission)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: '#059669',
                      fontWeight: 700,
                      textDecoration: 'underline',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <FileText size={13} />
                    <span>
                      {submission.originalFileName || 'answer-key.pdf'}
                      {submission.fileSizeBytes ? ` (${(submission.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)` : ''}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Official URL:</span>
                  <a
                    href={submission.paperUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--primary)',
                      fontWeight: 600,
                      textDecoration: 'underline',
                      wordBreak: 'break-all',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <span style={{ maxWidth: 520, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {submission.paperUrl}
                    </span>
                    <ExternalLink size={12} />
                  </a>
                </>
              )}
            </div>

            {submission.notes && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', fontStyle: 'italic', borderTop: '1px solid var(--border-subtle)', paddingTop: 6 }}>
                Notes: &quot;{submission.notes}&quot;
              </div>
            )}
          </div>

          {/* Loading */}
          {loadingPreview && (
            <div style={{ textAlign: 'center', padding: '48px 16px', background: '#f8fafc', borderRadius: 14, border: '1px dashed var(--border-subtle)' }}>
              <RefreshCw size={32} className="spin-slow" color="var(--primary)" style={{ margin: '0 auto 14px' }} />
              <div style={{ color: 'var(--text-main)', fontWeight: 800, fontSize: '0.98rem' }}>
                Scanning &amp; Loading All Questions...
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem', margin: '6px auto 0', maxWidth: 460 }}>
                Parsing exam metadata, sections, answer keys, comprehension passages, and diagram images for full review...
              </div>
            </div>
          )}

          {/* Error */}
          {!loadingPreview && preview?.error && (
            <div
              style={{
                padding: '16px 20px',
                borderRadius: 12,
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: '#dc2626'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 4 }}>
                <AlertCircle size={16} color="#dc2626" />
                <span>Could Not Automatically Parse Document</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#b91c1c' }}>{preview.error}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>
                {submission.submissionType === 'PDF'
                  ? 'You can click "Uploaded PDF" above to inspect the file. If it is unreadable or invalid, click "Reject & Delete".'
                  : 'You can open the raw link to check if it is active. If the URL is broken or invalid, click "Reject & Delete".'}
              </div>
            </div>
          )}

          {/* Loaded Preview */}
          {!loadingPreview && preview && !preview.error && (
            <div style={{ display: 'grid', gap: 16 }}>
              {preview.redundancy?.isDuplicate && (
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: 12,
                    background: 'rgba(217, 119, 6, 0.1)',
                    border: '1px solid rgba(217, 119, 6, 0.25)',
                    color: '#b45309'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem' }}>
                    <AlertCircle size={16} color="#d97706" />
                    <span>Existing Live Mock Found (Anti-Redundancy Protection Active)</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', marginTop: 4, lineHeight: 1.4, color: '#92400e' }}>
                    {preview.redundancy.reason}
                  </div>
                </div>
              )}

              {/* Status Callout */}
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 10,
                  background: 'rgba(5, 150, 105, 0.1)',
                  border: '1px solid rgba(5, 150, 105, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <CheckCircle2 size={18} color="#059669" style={{ flexShrink: 0 }} />
                <div style={{ fontSize: '0.85rem', color: '#047857', fontWeight: 700 }}>
                  Official Paper Verified! {allQuestions.length} question(s) extracted across {sectionsWithCounts.length} section(s). Click any section below to inspect and edit.
                </div>
              </div>

              {/* Extracted Metadata Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 10
                }}
              >
                <div style={{ padding: '12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Parsed Exam Name</div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', fontWeight: 800, marginTop: 4 }}>{preview.examName}</div>
                </div>

                <div style={{ padding: '12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Date &amp; Shift</div>
                  <div style={{ fontSize: '0.9rem', color: '#0284c7', fontWeight: 800, marginTop: 4 }}>
                    {preview.examDate} — {preview.shift}
                  </div>
                </div>

                <div style={{ padding: '12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Total Questions</div>
                  <div style={{ fontSize: '0.9rem', color: '#059669', fontWeight: 800, marginTop: 4 }}>
                    {allQuestions.length} Questions
                  </div>
                </div>

                <div style={{ padding: '12px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Target Category</div>
                  <div style={{ fontSize: '0.9rem', color: '#d97706', fontWeight: 800, marginTop: 4 }}>
                    {preview.category || submission.category || 'General'}
                  </div>
                </div>
              </div>

              {/* Multi-Shift Switcher if PDF contains multiple shifts */}
              {preview.isMultiShift && Array.isArray(preview.shifts) && preview.shifts.length > 1 && (
                <div style={{ padding: '12px 14px', borderRadius: 10, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 8 }}>
                    Detected Shifts ({preview.shifts.length}):
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {preview.shifts.map((s) => {
                      const active = (preview.activeShiftIndex || 0) === s.shiftIndex;
                      return (
                        <button
                          key={s.shiftIndex}
                          type="button"
                          onClick={() => onSwitchShift(s.shiftIndex)}
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '5px 10px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            background: active ? '#0284c7' : '#ffffff',
                            color: active ? '#ffffff' : 'var(--text-main)',
                            border: active ? '1px solid #0284c7' : '1px solid var(--border-subtle)'
                          }}
                        >
                          {s.examDate} • {s.shift} ({s.totalQuestions} Qs)
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mock Creation Options: Full Mock + Sectional Test Builder (Sectionals Only) */}
              <div
                style={{
                  padding: '16px',
                  borderRadius: 12,
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  display: 'grid',
                  gap: 14
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                    <ShieldCheck size={16} color="#059669" />
                    <span>Mock Creation Options</span>
                  </div>
                  <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#64748b' }}>
                    Rename / merge applies to <strong>sectional tests only</strong> — Full Mock stays untouched.
                  </span>
                </div>

                {/* Top-level checkboxes: Full Mock & Sectional Tests */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '12px 14px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: createFullMock ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: createFullMock ? 'rgba(5, 150, 105, 0.06)' : '#f8fafc',
                      transition: 'all 140ms ease'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={createFullMock}
                      onChange={(e) => setCreateFullMock(e.target.checked)}
                      style={{ marginTop: 2, width: 16, height: 16, accentColor: '#059669', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <span style={{ display: 'grid', gap: 2 }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
                        Create Full Mock Test
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.35 }}>
                        All {allQuestions.length} Qs across {sectionsWithCounts.length} original section{sectionsWithCounts.length === 1 ? '' : 's'} (unchanged).
                      </span>
                    </span>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '12px 14px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: createSectionals ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                      background: createSectionals ? 'rgba(79, 70, 229, 0.06)' : '#f8fafc',
                      transition: 'all 140ms ease'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={createSectionals}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setCreateSectionals(checked);
                        if (!checked) {
                          setMergeMode(false);
                          setMergeSelectionIds([]);
                        }
                      }}
                      style={{ marginTop: 2, width: 16, height: 16, accentColor: '#4f46e5', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <span style={{ display: 'grid', gap: 2 }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>
                        Create Sectional Test(s)
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.35 }}>
                        Choose sections below, rename them, or merge 2+ into one sectional test.
                      </span>
                    </span>
                  </label>
                </div>

                {/* Validation warning when neither mock output is selected */}
                {!createFullMock && !createSectionals && (
                  <div
                    role="alert"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: 'rgba(225, 29, 72, 0.08)',
                      border: '1px solid rgba(225, 29, 72, 0.25)',
                      color: '#be123c',
                      fontSize: '0.78rem',
                      fontWeight: 700
                    }}
                  >
                    <AlertCircle size={15} />
                    <span>Please check &ldquo;Create Full Mock Test&rdquo; and/or &ldquo;Create Sectional Test(s)&rdquo; before approving.</span>
                  </div>
                )}

                {/* Sectional Builder Panel (only shown when Create Sectional Tests is checked) */}
                {createSectionals && sectionalGroups.length > 0 && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      display: 'grid',
                      gap: 10
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1e293b' }}>
                        {mergeMode
                          ? `Select 2+ sections to merge (${mergeSelectionIds.length} picked)`
                          : `Sectional Tests (${selectedSectionalGroups.length} of ${sectionalGroups.length} selected)`}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {!mergeMode ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setSectionalGroups((prev) => prev.map((g) => ({ ...g, selected: true })))}
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '4px 9px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                cursor: 'pointer'
                              }}
                            >
                              Select All
                            </button>
                            <button
                              type="button"
                              onClick={() => setSectionalGroups((prev) => prev.map((g) => ({ ...g, selected: false })))}
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '4px 9px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                cursor: 'pointer'
                              }}
                            >
                              Clear
                            </button>
                            {sectionalGroups.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMergeMode(true);
                                  setMergeSelectionIds([]);
                                  setBuilderNotice(null);
                                }}
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '4px 10px',
                                  borderRadius: 6,
                                  border: '1px solid #4f46e5',
                                  background: 'rgba(79, 70, 229, 0.08)',
                                  color: '#4338ca',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                              >
                                <GitMerge size={13} />
                                <span>Merge Sections</span>
                              </button>
                            )}
                            {isSectionalPlanCustomized && (
                              <button
                                type="button"
                                onClick={handleResetSectionalBuilder}
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '4px 9px',
                                  borderRadius: 6,
                                  border: '1px solid #cbd5e1',
                                  background: '#ffffff',
                                  color: '#475569',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                              >
                                <Undo2 size={12} />
                                <span>Reset</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={handleMergeSelectedGroups}
                              disabled={mergeSelectionIds.length < 2}
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '4px 10px',
                                borderRadius: 6,
                                border: '1px solid #4f46e5',
                                background: mergeSelectionIds.length >= 2 ? '#4f46e5' : '#e2e8f0',
                                color: mergeSelectionIds.length >= 2 ? '#ffffff' : '#64748b',
                                cursor: mergeSelectionIds.length >= 2 ? 'pointer' : 'not-allowed',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4
                              }}
                            >
                              <GitMerge size={13} />
                              <span>Combine ({mergeSelectionIds.length}) into 1</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMergeMode(false);
                                setMergeSelectionIds([]);
                                setBuilderNotice(null);
                              }}
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                padding: '4px 9px',
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#334155',
                                cursor: 'pointer'
                              }}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {builderNotice && (
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#4338ca', background: 'rgba(79, 70, 229, 0.08)', padding: '6px 10px', borderRadius: 6 }}>
                        {builderNotice}
                      </div>
                    )}

                    <div style={{ display: 'grid', gap: 8 }}>
                      {sectionalGroups.map((group) => {
                        const qCount = getGroupQuestionCount(group);
                        const isPickedForMerge = mergeSelectionIds.includes(group.id);
                        const isMerged = group.sourceSections.length > 1;
                        return (
                          <div
                            key={group.id}
                            style={{
                              display: 'grid',
                              gap: 6,
                              padding: '9px 12px',
                              borderRadius: 8,
                              background: '#ffffff',
                              border: mergeMode
                                ? isPickedForMerge
                                  ? '1.5px solid #4f46e5'
                                  : '1px solid #cbd5e1'
                                : group.selected
                                  ? '1px solid rgba(5, 150, 105, 0.45)'
                                  : '1px solid #e2e8f0',
                              opacity: !mergeMode && !group.selected ? 0.65 : 1
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <input
                                type="checkbox"
                                checked={mergeMode ? isPickedForMerge : group.selected}
                                onChange={() =>
                                  mergeMode
                                    ? handleToggleMergePick(group.id)
                                    : handleToggleGroupSelected(group.id)
                                }
                                aria-label={
                                  mergeMode
                                    ? `Pick ${group.name} to merge`
                                    : `Include ${group.name} sectional test`
                                }
                                style={{
                                  width: 16,
                                  height: 16,
                                  accentColor: mergeMode ? '#4f46e5' : '#059669',
                                  cursor: 'pointer',
                                  flexShrink: 0
                                }}
                              />

                              <input
                                type="text"
                                value={group.name}
                                onChange={(e) => handleRenameGroup(group.id, e.target.value)}
                                maxLength={120}
                                aria-label={`Rename sectional test for ${group.sourceSections.join(', ')}`}
                                placeholder="Enter sectional test name..."
                                disabled={mergeMode}
                                style={{
                                  flex: '1 1 220px',
                                  minWidth: 180,
                                  padding: '5px 10px',
                                  borderRadius: 6,
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.82rem',
                                  fontWeight: 700,
                                  color: '#0f172a',
                                  background: mergeMode ? '#f8fafc' : '#ffffff'
                                }}
                              />

                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '3px 9px',
                                  borderRadius: 999,
                                  background: 'rgba(15, 23, 42, 0.06)',
                                  color: '#334155',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {qCount} Qs
                              </span>

                              {isMerged && !mergeMode && (
                                <button
                                  type="button"
                                  onClick={() => handleUnmergeGroup(group.id)}
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    border: '1px solid rgba(217, 119, 6, 0.35)',
                                    background: 'rgba(245, 158, 11, 0.1)',
                                    color: '#b45309',
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  Unmerge
                                </button>
                              )}
                            </div>

                            {(isMerged || group.name.trim() !== group.sourceSections[0]) && (
                              <div style={{ paddingLeft: 26, display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', fontSize: '0.7rem', color: '#64748b' }}>
                                <span>{isMerged ? 'Merged from:' : 'Original section:'}</span>
                                {group.sourceSections.map((src) => (
                                  <span
                                    key={src}
                                    style={{
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: isMerged ? 'rgba(79, 70, 229, 0.08)' : '#f1f5f9',
                                      color: isMerged ? '#4338ca' : '#475569',
                                      fontWeight: 600
                                    }}
                                  >
                                    {src}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {selectedSectionalGroups.length === 0 && !mergeMode && (
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#be123c' }}>
                        Select at least one section above, or uncheck &ldquo;Create Sectional Test(s)&rdquo;.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Clickable Section Pills */}
              {sectionsWithCounts.length > 0 && (
                <div style={{ padding: '14px', borderRadius: 12, background: '#f8fafc', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 10 }}>
                    <Layers size={14} color="var(--primary)" />
                    <span>Detected Subsections ({sectionsWithCounts.length}) — click a section to inspect its questions:</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleSelectSection('ALL')}
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        padding: '6px 12px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: selectedSection === 'ALL' ? '#4f46e5' : '#ffffff',
                        color: selectedSection === 'ALL' ? '#ffffff' : 'var(--text-main)',
                        border: selectedSection === 'ALL' ? '1px solid #4f46e5' : '1px solid rgba(79, 70, 229, 0.25)',
                        boxShadow: selectedSection === 'ALL' ? '0 3px 10px rgba(79, 70, 229, 0.24)' : 'none',
                        transition: 'all 150ms ease'
                      }}
                    >
                      All Sections ({allQuestions.length})
                    </button>

                    {sectionsWithCounts.map((sec) => {
                      const isActive = selectedSection === sec.name;
                      return (
                        <button
                          key={sec.name}
                          type="button"
                          onClick={() => handleSelectSection(sec.name)}
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            padding: '6px 12px',
                            borderRadius: 8,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            background: isActive ? '#4f46e5' : 'rgba(79, 70, 229, 0.06)',
                            color: isActive ? '#ffffff' : '#4338ca',
                            border: isActive ? '1px solid #4f46e5' : '1px solid rgba(79, 70, 229, 0.25)',
                            boxShadow: isActive ? '0 3px 10px rgba(79, 70, 229, 0.24)' : 'none',
                            transition: 'all 150ms ease'
                          }}
                        >
                          <span>{sec.name}</span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              padding: '1px 6px',
                              borderRadius: 999,
                              background: isActive ? 'rgba(255,255,255,0.22)' : '#ffffff',
                              color: isActive ? '#ffffff' : '#475569'
                            }}
                          >
                            {sec.count}
                          </span>
                          {sec.editedCount > 0 && (
                            <span
                              title={`${sec.editedCount} edited question(s)`}
                              style={{
                                fontSize: '0.66rem',
                                padding: '1px 5px',
                                borderRadius: 999,
                                background: '#f59e0b',
                                color: '#ffffff',
                                fontWeight: 800
                              }}
                            >
                              {sec.editedCount}✎
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Question Browser Header + Search + Quick Jump Strip */}
              <div ref={questionsContainerRef} style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Eye size={16} color="#0284c7" />
                    <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>
                      {selectedSection === 'ALL' ? 'All Questions' : selectedSection} — User Mock View ({visibleQuestions.length})
                    </strong>
                  </div>

                  <div style={{ position: 'relative', minWidth: 220, flex: '0 1 280px' }}>
                    <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      placeholder="Search question #, text, or option..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '7px 10px 7px 32px',
                        borderRadius: 8,
                        border: '1px solid var(--border-medium)',
                        fontSize: '0.8rem',
                        color: 'var(--text-main)',
                        background: '#ffffff'
                      }}
                    />
                  </div>
                </div>

                {/* Quick Jump Number Palette */}
                {visibleQuestions.length > 1 && visibleQuestions.length <= 60 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {visibleQuestions.map((q) => (
                      <button
                        key={q.editKey}
                        type="button"
                        onClick={() => handleJumpToQuestion(q.editKey)}
                        style={{
                          minWidth: 32,
                          height: 28,
                          padding: '0 6px',
                          borderRadius: 6,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: q.isEdited ? '1px solid #d97706' : '1px solid #cbd5e1',
                          background: q.isEdited ? 'rgba(245, 158, 11, 0.14)' : '#ffffff',
                          color: q.isEdited ? '#b45309' : '#334155'
                        }}
                        title={q.isEdited ? `Q.${q.questionNumber} (Edited)` : `Jump to Q.${q.questionNumber}`}
                      >
                        {q.questionNumber}
                      </button>
                    ))}
                  </div>
                )}

                {/* Inline Save Notice */}
                {saveNotice && (
                  <div
                    role="status"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 14px',
                      borderRadius: 10,
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      background: saveNotice.type === 'error' ? 'rgba(225, 29, 72, 0.08)' : 'rgba(5, 150, 105, 0.1)',
                      border: saveNotice.type === 'error' ? '1px solid rgba(225, 29, 72, 0.3)' : '1px solid rgba(5, 150, 105, 0.3)',
                      color: saveNotice.type === 'error' ? '#be123c' : '#047857'
                    }}
                  >
                    {saveNotice.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                    <span>{saveNotice.text}</span>
                  </div>
                )}

                {/* Question Cards (Authentic CBT User Mock View + Inline Edit) */}
                {visibleQuestions.length === 0 ? (
                  <div style={{ padding: '28px', textAlign: 'center', borderRadius: 12, background: '#f8fafc', border: '1px dashed var(--border-subtle)', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    No questions match your current section or search filter.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 14 }}>
                    {visibleQuestions.map((q) => {
                      const isEditing = editingKey === q.editKey;
                      const isSaving = savingKey === q.editKey;
                      const correctIdx = Number(q.correctOptionIndex);
                      const opts = Array.isArray(q.options) ? q.options : [];
                      const displayStatement = q.statementOnly || q.text || '';

                      return (
                        <div
                          key={q.editKey}
                          ref={(el) => {
                            questionCardRefs.current[q.editKey] = el;
                          }}
                          style={{
                            borderRadius: 12,
                            border: isEditing
                              ? '2px solid #4f46e5'
                              : q.isEdited
                              ? '1.5px solid rgba(217, 119, 6, 0.5)'
                              : '1px solid #cbd5e1',
                            background: '#ffffff',
                            overflow: 'hidden',
                            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                            contentVisibility: 'auto',
                            containIntrinsicSize: 'auto 220px'
                          }}
                        >
                          {/* Authentic CBT-style Question Header Bar */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 8,
                              padding: '9px 14px',
                              background: '#f8fafc',
                              borderBottom: '1px solid #e2e8f0'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontSize: '0.78rem',
                                  fontWeight: 800,
                                  padding: '3px 9px',
                                  borderRadius: 6,
                                  background: '#0072bc',
                                  color: '#ffffff'
                                }}
                              >
                                Question No. {q.questionNumber}
                              </span>
                              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                                {q.section || 'General'}
                              </span>
                              {q.isEdited && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 800,
                                    padding: '2px 7px',
                                    borderRadius: 999,
                                    background: 'rgba(245, 158, 11, 0.16)',
                                    color: '#b45309',
                                    border: '1px solid rgba(245, 158, 11, 0.35)'
                                  }}
                                >
                                  Edited
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <span style={{ fontSize: '0.73rem', color: '#475569', fontWeight: 600 }}>
                                Correct: <strong style={{ color: '#059669' }}>+{q.marks ?? 1}</strong> | Negative:{' '}
                                <strong style={{ color: '#e11d48' }}>-{Math.abs(q.negativeMarks ?? 0.25)}</strong>
                              </span>

                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => startEdit(q)}
                                  className="btn btn-soft btn-sm"
                                  style={{
                                    fontSize: '0.74rem',
                                    padding: '5px 10px',
                                    gap: 5,
                                    fontWeight: 700,
                                    color: '#4f46e5',
                                    borderColor: 'rgba(79, 70, 229, 0.25)',
                                    background: 'rgba(79, 70, 229, 0.06)'
                                  }}
                                >
                                  <Edit2 size={12} />
                                  <span>Edit Question &amp; Options</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Body: Live CBT View OR Inline Editor */}
                          {isEditing && draft ? (
                            <div style={{ padding: '16px', display: 'grid', gap: 14, background: '#f8fafc' }}>
                              <div className="form-field">
                                <label style={{ fontSize: '0.78rem' }}>Passage / Comprehension (Optional)</label>
                                <textarea
                                  value={draft.passage}
                                  onChange={(e) => setDraft((prev) => ({ ...prev, passage: e.target.value }))}
                                  placeholder="Leave blank if this question does not have a passage..."
                                  style={{ minHeight: 70, fontSize: '0.84rem' }}
                                />
                              </div>

                              <div className="form-field">
                                <label style={{ fontSize: '0.78rem' }}>Question Statement</label>
                                <textarea
                                  value={draft.statementOnly}
                                  onChange={(e) => setDraft((prev) => ({ ...prev, statementOnly: e.target.value }))}
                                  style={{ minHeight: 90, fontSize: '0.86rem' }}
                                />
                              </div>

                              <div style={{ display: 'grid', gap: 8 }}>
                                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)' }}>
                                  Options (select the correct answer radio button)
                                </div>
                                {draft.options.map((optVal, oIdx) => {
                                  const isSelectedCorrect = draft.correctOptionIndex === oIdx;
                                  return (
                                    <div
                                      key={oIdx}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        padding: '8px 10px',
                                        borderRadius: 10,
                                        background: isSelectedCorrect ? 'rgba(5, 150, 105, 0.08)' : '#ffffff',
                                        border: isSelectedCorrect ? '1.5px solid #059669' : '1px solid #cbd5e1'
                                      }}
                                    >
                                      <input
                                        type="radio"
                                        name={`correct_${q.editKey}`}
                                        checked={isSelectedCorrect}
                                        onChange={() => setDraft((prev) => ({ ...prev, correctOptionIndex: oIdx }))}
                                        aria-label={`Mark option ${oIdx + 1} as correct`}
                                        style={{ accentColor: '#059669', width: 17, height: 17, flexShrink: 0 }}
                                      />
                                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: isSelectedCorrect ? '#047857' : '#64748b', width: 58, flexShrink: 0 }}>
                                        Option {oIdx + 1}
                                      </span>
                                      <input
                                        type="text"
                                        value={optVal}
                                        onChange={(e) =>
                                          setDraft((prev) => {
                                            const nextOpts = [...prev.options];
                                            nextOpts[oIdx] = e.target.value;
                                            return { ...prev, options: nextOpts };
                                          })
                                        }
                                        style={{
                                          flex: 1,
                                          minHeight: 38,
                                          padding: '7px 10px',
                                          borderRadius: 8,
                                          border: '1px solid #cbd5e1',
                                          fontSize: '0.84rem',
                                          color: 'var(--text-main)',
                                          background: '#ffffff'
                                        }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
                                <div>
                                  {q.isEdited && (
                                    <button
                                      type="button"
                                      onClick={() => handleRevertEdit(q)}
                                      disabled={isSaving}
                                      className="btn btn-soft btn-sm"
                                      style={{ fontSize: '0.76rem', gap: 5, color: '#b45309', borderColor: 'rgba(217, 119, 6, 0.35)' }}
                                    >
                                      <RotateCcw size={13} />
                                      <span>Revert to Original</span>
                                    </button>
                                  )}
                                </div>

                                <div style={{ display: 'flex', gap: 8 }}>
                                  <button
                                    type="button"
                                    onClick={cancelEdit}
                                    disabled={isSaving}
                                    className="btn btn-soft btn-sm"
                                    style={{ fontSize: '0.78rem' }}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(q)}
                                    disabled={isSaving}
                                    className="btn btn-primary btn-sm"
                                    style={{
                                      fontSize: '0.78rem',
                                      gap: 5,
                                      background: 'linear-gradient(135deg, #4f46e5, #0284c7)'
                                    }}
                                  >
                                    <Save size={13} />
                                    <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div style={{ padding: '16px', display: 'grid', gap: 12 }}>
                              {/* Passage Preview (matches CBT test view) */}
                              {q.passage && (
                                <div
                                  style={{
                                    padding: '12px 14px',
                                    borderRadius: 8,
                                    background: '#f8fafc',
                                    border: '1px solid #cbd5e1',
                                    borderLeft: '3px solid #0072bc',
                                    fontSize: '0.86rem',
                                    color: '#1e293b',
                                    lineHeight: 1.6,
                                    whiteSpace: 'pre-line'
                                  }}
                                >
                                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0072bc', marginBottom: 4, textTransform: 'uppercase' }}>
                                    Comprehension / Passage
                                  </div>
                                  {renderFormattedText(q.passage)}
                                </div>
                              )}

                              {/* Question Statement (exact safe React rendering used in live mock test) */}
                              <div
                                style={{
                                  fontSize: '0.94rem',
                                  fontWeight: 600,
                                  color: '#0f172a',
                                  lineHeight: 1.6,
                                  whiteSpace: 'pre-line'
                                }}
                              >
                                {renderFormattedText(displayStatement)}
                              </div>

                              {/* Options (radio circles, no redundant 1/2/3/4 numbering — matches live CBT test) */}
                              <div style={{ display: 'grid', gap: 8 }}>
                                {opts.map((opt, oIdx) => {
                                  const isCorrect = oIdx === correctIdx;
                                  return (
                                    <div
                                      key={oIdx}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: 10,
                                        padding: '10px 12px',
                                        borderRadius: 8,
                                        background: isCorrect ? 'rgba(5, 150, 105, 0.09)' : '#f8fafc',
                                        border: isCorrect ? '1.5px solid rgba(5, 150, 105, 0.45)' : '1px solid #e2e8f0',
                                        color: isCorrect ? '#065f46' : '#1e293b',
                                        fontSize: '0.88rem',
                                        fontWeight: isCorrect ? 700 : 500
                                      }}
                                    >
                                      <span
                                        aria-hidden="true"
                                        style={{
                                          width: 16,
                                          height: 16,
                                          borderRadius: '50%',
                                          marginTop: 2,
                                          flexShrink: 0,
                                          border: isCorrect ? '5px solid #059669' : '2px solid #94a3b8',
                                          background: '#ffffff'
                                        }}
                                      />
                                      <div style={{ flex: 1, lineHeight: 1.5 }}>
                                        {renderFormattedText(stripOptionNumberPrefix(opt))}
                                      </div>
                                      {isCorrect && (
                                        <span
                                          style={{
                                            fontSize: '0.7rem',
                                            fontWeight: 800,
                                            color: '#047857',
                                            background: 'rgba(5, 150, 105, 0.14)',
                                            padding: '2px 8px',
                                            borderRadius: 999,
                                            flexShrink: 0
                                          }}
                                        >
                                          ✓ Correct Answer
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Dynamic Ingestion Summary */}
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', background: '#f8fafc', padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                💡 <strong style={{ color: 'var(--text-main)' }}>On Approval:</strong>{' '}
                {!createFullMock && !createSectionals ? (
                  <span style={{ color: '#be123c', fontWeight: 700 }}>Select Full Mock and/or Sectional Tests above to publish.</span>
                ) : (
                  <>
                    Publishes{' '}
                    {createFullMock && (
                      <>
                        <strong>1 Full Mock Test</strong> ({allQuestions.length} Qs across {sectionsWithCounts.length} original section{sectionsWithCounts.length === 1 ? '' : 's'}, unchanged)
                        {createSectionals && selectedSectionalGroups.length > 0 ? ' + ' : ''}
                      </>
                    )}
                    {createSectionals && (
                      selectedSectionalGroups.length > 0 ? (
                        <>
                          <strong>{selectedSectionalGroups.length} Sectional Test{selectedSectionalGroups.length === 1 ? '' : 's'}</strong>{' '}
                          ({selectedSectionalGroups
                            .map((g) => `"${g.name.trim() || g.sourceSections.join(' + ')}" (${getGroupQuestionCount(g)} Qs)`)
                            .join(', ')})
                        </>
                      ) : (
                        <span style={{ color: '#be123c', fontWeight: 700 }}>0 sectional sections selected</span>
                      )
                    )}{' '}
                    under <strong>{preview.category || submission.category}</strong>
                    {totalEditedCount > 0 ? (
                      <>
                        {' '}with all <strong style={{ color: '#b45309' }}>{totalEditedCount} edited question(s)</strong> applied.
                      </>
                    ) : '.'}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            padding: '14px 26px',
            borderTop: '1px solid var(--border-subtle)',
            background: '#ffffff',
            flexShrink: 0
          }}
        >
          <button
            type="button"
            onClick={() => onReject(submission.id, submission.examTitle)}
            disabled={rejecting}
            className="btn btn-soft"
            style={{
              color: '#dc2626',
              borderColor: 'rgba(239, 68, 68, 0.3)',
              gap: 6,
              fontWeight: 600
            }}
          >
            <Trash2 size={14} />
            <span>{rejecting ? 'Removing...' : 'Reject & Delete'}</span>
          </button>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-soft"
              style={{ fontWeight: 600 }}
            >
              Close
            </button>

            <button
              type="button"
              onClick={handleConfirmApprove}
              disabled={!canApproveMocks}
              className="btn btn-primary"
              style={{
                fontWeight: 700,
                gap: 6,
                background: canApproveMocks ? 'linear-gradient(135deg, #059669, #10b981)' : '#cbd5e1',
                boxShadow: canApproveMocks ? '0 4px 14px rgba(16, 185, 129, 0.3)' : 'none',
                cursor: canApproveMocks ? 'pointer' : 'not-allowed'
              }}
            >
              <CheckCircle2 size={16} />
              <span>{approveButtonLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
