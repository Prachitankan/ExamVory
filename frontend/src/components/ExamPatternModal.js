'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Plus, Trash2, Save, Layers, Timer, Zap, CheckCircle2, AlertCircle } from 'lucide-react';
import { ALL_EXAM_CATEGORIES } from '../utils/categories';

const CANONICAL_SUBJECTS = [
  'General Awareness',
  'General Intelligence and Reasoning Ability',
  'Arithmetical and Numerical Ability',
  'English Language and Comprehension',
  'Hindi Language and Comprehension',
  'Computer Knowledge',
  'General Science',
  'Child Development & Pedagogy'
];

const EXAM_TYPE_PRESETS = ['DSSSB', 'SSC', 'BANKING', 'RAILWAYS', 'STATE_PSC', 'OTHER'];

function buildInitialForm(pattern) {
  if (pattern) {
    const sp = pattern.sectionalPattern || {};
    const sections =
      Array.isArray(pattern.sections) && pattern.sections.length > 0
        ? pattern.sections.map((s) => ({
            name: s.name || '',
            subject: s.subject || s.name || 'General Awareness',
            questionCount: s.questionCount ?? 25,
            durationMinutes: s.durationMinutes ?? 0,
            subsections: s.subsections ?? 1
          }))
        : [
            {
              name: 'General Awareness',
              subject: 'General Awareness',
              questionCount: 25,
              durationMinutes: 0,
              subsections: 1
            }
          ];

    return {
      id: pattern.id,
      name: pattern.name || '',
      examType: pattern.examType || 'DSSSB',
      targetCategories: Array.isArray(pattern.targetCategories) ? [...pattern.targetCategories] : [],
      timerType: pattern.timerType || (pattern.rules?.sectionalTimer ? 'SECTIONAL' : 'COLLECTIVE'),
      durationMinutes: pattern.durationMinutes ?? 120,
      correctMarks: pattern.correctMarks ?? 1,
      negativeMarking: pattern.negativeMarking ?? 0.25,
      noSectionSwitch: pattern.rules?.noSectionSwitch !== false,
      sectionalTimer: Boolean(pattern.rules?.sectionalTimer || pattern.timerType === 'SECTIONAL'),
      sectionalDurationMinutes: pattern.rules?.sectionalDurationMinutes ?? 15,
      subsectionsPerSubject: pattern.rules?.subsectionsPerSubject ?? 1,
      sections,
      sectionalPattern: {
        timerType: sp.timerType || (pattern.timerType === 'SECTIONAL' ? 'SECTIONAL' : 'COLLECTIVE'),
        durationMinutes: sp.durationMinutes ?? (pattern.rules?.sectionalDurationMinutes || 20),
        questionsPerTest: sp.questionsPerTest ?? (sections[0]?.questionCount || 25),
        subsections: sp.subsections ?? (pattern.rules?.subsectionsPerSubject || 1),
        correctMarks: sp.correctMarks ?? (pattern.correctMarks ?? 1),
        negativeMarking: sp.negativeMarking ?? (pattern.negativeMarking ?? 0.25),
        noSectionSwitch:
          sp.noSectionSwitch !== undefined
            ? Boolean(sp.noSectionSwitch)
            : pattern.rules?.noSectionSwitch !== false
      },
      syncExistingMocks: true
    };
  }

  return {
    id: undefined,
    name: '',
    examType: 'RAILWAYS',
    targetCategories: [],
    timerType: 'COLLECTIVE',
    durationMinutes: 90,
    correctMarks: 1,
    negativeMarking: 0.33,
    noSectionSwitch: true,
    sectionalTimer: false,
    sectionalDurationMinutes: 20,
    subsectionsPerSubject: 1,
    sections: [
      {
        name: 'General Awareness',
        subject: 'General Awareness',
        questionCount: 40,
        durationMinutes: 0,
        subsections: 1
      },
      {
        name: 'Mathematics',
        subject: 'Arithmetical and Numerical Ability',
        questionCount: 30,
        durationMinutes: 0,
        subsections: 1
      },
      {
        name: 'General Intelligence & Reasoning',
        subject: 'General Intelligence and Reasoning Ability',
        questionCount: 30,
        durationMinutes: 0,
        subsections: 1
      }
    ],
    sectionalPattern: {
      timerType: 'COLLECTIVE',
      durationMinutes: 25,
      questionsPerTest: 30,
      subsections: 1,
      correctMarks: 1,
      negativeMarking: 0.33,
      noSectionSwitch: true
    },
    syncExistingMocks: true
  };
}

export default function ExamPatternModal({ initialPattern = null, onClose, onSave }) {
  const isEditing = Boolean(initialPattern?.id);
  const [form, setForm] = useState(() => buildInitialForm(initialPattern));
  const [customCategory, setCustomCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalQuestions = useMemo(
    () =>
      form.sections.reduce(
        (acc, sec) => acc + Math.max(0, Number(sec.questionCount) || 0),
        0
      ),
    [form.sections]
  );

  const totalMarks = useMemo(
    () => Number((totalQuestions * (Number(form.correctMarks) || 0)).toFixed(2)),
    [totalQuestions, form.correctMarks]
  );

  const updateSection = (idx, field, val) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, [field]: val } : s))
    }));
  };

  const addSection = () => {
    setForm((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          name: '',
          subject: 'General Awareness',
          questionCount: 25,
          durationMinutes: prev.timerType === 'SECTIONAL' ? Number(prev.sectionalDurationMinutes) || 15 : 0,
          subsections: Number(prev.subsectionsPerSubject) || 1
        }
      ]
    }));
  };

  const removeSection = (idx) => {
    setForm((prev) => {
      if (prev.sections.length <= 1) return prev;
      return {
        ...prev,
        sections: prev.sections.filter((_, i) => i !== idx)
      };
    });
  };

  const toggleTargetCategory = (catName) => {
    setForm((prev) => {
      const exists = prev.targetCategories.includes(catName);
      return {
        ...prev,
        targetCategories: exists
          ? prev.targetCategories.filter((c) => c !== catName)
          : [...prev.targetCategories, catName]
      };
    });
  };

  const addCustomCategory = () => {
    const trimmed = customCategory.trim();
    if (!trimmed) return;
    if (!form.targetCategories.includes(trimmed)) {
      setForm((prev) => ({
        ...prev,
        targetCategories: [...prev.targetCategories, trimmed]
      }));
    }
    setCustomCategory('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Please enter an Exam Pattern Name.');
      return;
    }
    if (!form.examType.trim()) {
      setError('Please enter an Exam Type code (e.g. DSSSB, SSC, RAILWAYS).');
      return;
    }
    const validSections = form.sections.filter(
      (s) => s.name.trim() && Number(s.questionCount) >= 1
    );
    if (validSections.length === 0) {
      setError('Add at least one section with a name and 1 or more questions.');
      return;
    }

    const payload = {
      ...(form.id ? { id: form.id } : {}),
      name: form.name.trim(),
      examType: form.examType.trim().toUpperCase(),
      targetCategories: form.targetCategories,
      timerType: form.timerType,
      durationMinutes: Number(form.durationMinutes) || 120,
      totalQuestions,
      totalMarks,
      correctMarks: Number(form.correctMarks) || 1,
      negativeMarking: Math.abs(Number(form.negativeMarking) || 0),
      rules: {
        noSectionSwitch: Boolean(form.noSectionSwitch),
        sectionalTimer: form.timerType === 'SECTIONAL',
        sectionalDurationMinutes:
          form.timerType === 'SECTIONAL' ? Number(form.sectionalDurationMinutes) || 15 : 0,
        subsectionsPerSubject: Math.max(1, Number(form.subsectionsPerSubject) || 1)
      },
      sectionalPattern: {
        timerType: form.sectionalPattern.timerType,
        durationMinutes: Math.max(1, Number(form.sectionalPattern.durationMinutes) || 15),
        questionsPerTest: Math.max(1, Number(form.sectionalPattern.questionsPerTest) || 25),
        subsections: Math.max(1, Number(form.sectionalPattern.subsections) || 1),
        correctMarks: Number(form.sectionalPattern.correctMarks) || 1,
        negativeMarking: Math.abs(Number(form.sectionalPattern.negativeMarking) || 0),
        noSectionSwitch: Boolean(form.sectionalPattern.noSectionSwitch)
      },
      sections: validSections.map((s) => ({
        name: s.name.trim(),
        subject: (s.subject || s.name).trim(),
        questionCount: Math.max(1, Math.round(Number(s.questionCount) || 1)),
        durationMinutes: Math.max(0, Math.round(Number(s.durationMinutes) || 0)),
        subsections: Math.max(1, Math.round(Number(s.subsections) || 1))
      })),
      syncExistingMocks: Boolean(form.syncExistingMocks)
    };

    setSaving(true);
    try {
      await onSave(payload, isEditing);
    } catch (err) {
      setError(err.message || 'Failed to save exam pattern.');
    } finally {
      setSaving(false);
    }
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.76rem',
    fontWeight: 700,
    color: '#334155',
    marginBottom: 4
  };

  const inputStyle = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: '0.86rem'
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{ zIndex: 9999, padding: 16, overflowY: 'auto' }}
    >
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pattern-modal-title"
        style={{
          width: '100%',
          maxWidth: 860,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: 18,
          border: '1px solid var(--border-subtle)',
          padding: 24,
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
            paddingBottom: 14,
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'rgba(79, 70, 229, 0.1)',
                color: '#4f46e5',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <Layers size={20} />
            </div>
            <div>
              <h2
                id="pattern-modal-title"
                style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}
              >
                {isEditing ? 'Edit Exam Pattern (Full + Sectional)' : 'Add New Exam Pattern'}
              </h2>
              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Changes automatically reflect on exam category cards and mock test details.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#475569',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 16,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#b91c1c',
              fontSize: '0.84rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 20 }}>
          {/* 1. Basic Details */}
          <section
            style={{
              padding: 16,
              borderRadius: 12,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'grid',
              gap: 14
            }}
          >
            <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
              1. Pattern Identity & Target Categories
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <div>
                <label style={labelStyle} htmlFor="pat-name">Pattern Name</label>
                <input
                  id="pat-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. RRB NTPC CBT-1 Examination (100 Qs - 90 Min)"
                  style={inputStyle}
                  required
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="pat-type">Exam Group / Type</label>
                <input
                  id="pat-type"
                  list="exam-type-presets"
                  value={form.examType}
                  onChange={(e) => setForm({ ...form, examType: e.target.value.toUpperCase() })}
                  placeholder="DSSSB / SSC / RAILWAYS"
                  style={inputStyle}
                  required
                />
                <datalist id="exam-type-presets">
                  {EXAM_TYPE_PRESETS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label style={labelStyle}>
                Linked Exam Categories ({form.targetCategories.length} selected)
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {ALL_EXAM_CATEGORIES.map((cat) => {
                  const selected = form.targetCategories.includes(cat.name);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleTargetCategory(cat.name)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: selected ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                        background: selected ? '#4f46e5' : '#ffffff',
                        color: selected ? '#ffffff' : '#475569'
                      }}
                    >
                      {selected ? '✓ ' : ''}
                      {cat.shortName}
                    </button>
                  );
                })}
                {form.targetCategories
                  .filter((c) => !ALL_EXAM_CATEGORIES.some((ac) => ac.name === c))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      onClick={() => toggleTargetCategory(custom)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: '1px solid #0284c7',
                        background: '#0284c7',
                        color: '#ffffff'
                      }}
                    >
                      ✓ {custom} ×
                    </button>
                  ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomCategory();
                    }
                  }}
                  placeholder="Add custom exam category name..."
                  style={{ ...inputStyle, flex: 1 }}
                />
                <button
                  type="button"
                  onClick={addCustomCategory}
                  className="btn btn-soft btn-sm"
                  style={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  + Add Category
                </button>
              </div>
            </div>
          </section>

          {/* 2. Full-Length Mock Pattern */}
          <section
            style={{
              padding: 16,
              borderRadius: 12,
              background: 'rgba(79, 70, 229, 0.04)',
              border: '1px solid rgba(79, 70, 229, 0.2)',
              display: 'grid',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.9rem', fontWeight: 800, color: '#3730a3' }}>
                <Timer size={16} />
                <span>2. Full-Length Mock Pattern</span>
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#4f46e5' }}>
                Auto Totals: {totalQuestions} Qs • {totalMarks} Marks
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Timer Type</label>
                <select
                  value={form.timerType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      timerType: e.target.value,
                      sectionalTimer: e.target.value === 'SECTIONAL'
                    })
                  }
                  style={inputStyle}
                >
                  <option value="COLLECTIVE">Collective Timer</option>
                  <option value="SECTIONAL">Sectional Timer</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Total Duration (min)</label>
                <input
                  type="number"
                  min={1}
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  style={inputStyle}
                />
              </div>

              {form.timerType === 'SECTIONAL' && (
                <div>
                  <label style={labelStyle}>Per-Section (min)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.sectionalDurationMinutes}
                    onChange={(e) => setForm({ ...form, sectionalDurationMinutes: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              )}

              <div>
                <label style={labelStyle}>Correct Marks (+)</label>
                <input
                  type="number"
                  step="0.25"
                  min={0.25}
                  value={form.correctMarks}
                  onChange={(e) => setForm({ ...form, correctMarks: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Negative Marks (-)</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={form.negativeMarking}
                  onChange={(e) => setForm({ ...form, negativeMarking: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Subsections / Subject</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={form.subsectionsPerSubject}
                  onChange={(e) => setForm({ ...form, subsectionsPerSubject: e.target.value })}
                  style={inputStyle}
                />
              </div>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.noSectionSwitch}
                onChange={(e) => setForm({ ...form, noSectionSwitch: e.target.checked })}
                style={{ accentColor: '#4f46e5', width: 16, height: 16 }}
              />
              Strict sequential locking (no switching between sections)
            </label>

            {/* Sections Taxonomy Builder */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                  Sections Taxonomy ({form.sections.length})
                </span>
                <button
                  type="button"
                  onClick={addSection}
                  className="btn btn-soft btn-sm"
                  style={{ fontSize: '0.76rem', fontWeight: 700, padding: '4px 10px' }}
                >
                  <Plus size={13} /> Add Section
                </button>
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                {form.sections.map((sec, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.5fr 1.4fr 0.65fr 0.65fr 0.6fr auto',
                      gap: 8,
                      alignItems: 'center',
                      background: '#ffffff',
                      padding: 8,
                      borderRadius: 10,
                      border: '1px solid #e2e8f0'
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Section Display Name"
                      value={sec.name}
                      onChange={(e) => updateSection(idx, 'name', e.target.value)}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '0.8rem' }}
                      required
                    />
                    <div>
                      <input
                        list={`subject-list-${idx}`}
                        placeholder="Canonical Subject"
                        value={sec.subject}
                        onChange={(e) => updateSection(idx, 'subject', e.target.value)}
                        style={{ ...inputStyle, padding: '6px 8px', fontSize: '0.8rem' }}
                        required
                      />
                      <datalist id={`subject-list-${idx}`}>
                        {CANONICAL_SUBJECTS.map((subj) => (
                          <option key={subj} value={subj} />
                        ))}
                      </datalist>
                    </div>
                    <input
                      type="number"
                      min={1}
                      title="Questions"
                      placeholder="Qs"
                      value={sec.questionCount}
                      onChange={(e) => updateSection(idx, 'questionCount', e.target.value)}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '0.8rem' }}
                      required
                    />
                    <input
                      type="number"
                      min={0}
                      title="Timer (min)"
                      placeholder="Min"
                      value={sec.durationMinutes}
                      onChange={(e) => updateSection(idx, 'durationMinutes', e.target.value)}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '0.8rem' }}
                    />
                    <input
                      type="number"
                      min={1}
                      title="Subsections"
                      placeholder="Subs"
                      value={sec.subsections}
                      onChange={(e) => updateSection(idx, 'subsections', e.target.value)}
                      style={{ ...inputStyle, padding: '6px 8px', fontSize: '0.8rem' }}
                    />
                    <button
                      type="button"
                      onClick={() => removeSection(idx)}
                      disabled={form.sections.length <= 1}
                      aria-label={`Remove section ${idx + 1}`}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 6,
                        border: '1px solid #fecaca',
                        background: form.sections.length <= 1 ? '#f1f5f9' : '#fef2f2',
                        color: form.sections.length <= 1 ? '#94a3b8' : '#dc2626',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: form.sections.length <= 1 ? 'not-allowed' : 'pointer'
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                  Columns: Section Name • Canonical Subject • Questions • Section Timer (min, optional) • Subsections
                </div>
              </div>
            </div>
          </section>

          {/* 3. Sectional Mock Pattern */}
          <section
            style={{
              padding: 16,
              borderRadius: 12,
              background: 'rgba(2, 132, 199, 0.04)',
              border: '1px solid rgba(2, 132, 199, 0.25)',
              display: 'grid',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.9rem', fontWeight: 800, color: '#0369a1' }}>
              <Zap size={16} />
              <span>3. Sectional Mock Pattern</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Timer Type</label>
                <select
                  value={form.sectionalPattern.timerType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, timerType: e.target.value }
                    })
                  }
                  style={inputStyle}
                >
                  <option value="COLLECTIVE">Collective Timer</option>
                  <option value="SECTIONAL">Timed Parts</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Duration (min)</label>
                <input
                  type="number"
                  min={1}
                  value={form.sectionalPattern.durationMinutes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, durationMinutes: e.target.value }
                    })
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Questions / Test</label>
                <input
                  type="number"
                  min={1}
                  value={form.sectionalPattern.questionsPerTest}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, questionsPerTest: e.target.value }
                    })
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Parts / Subsections</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={form.sectionalPattern.subsections}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, subsections: e.target.value }
                    })
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Correct Marks (+)</label>
                <input
                  type="number"
                  step="0.25"
                  min={0.25}
                  value={form.sectionalPattern.correctMarks}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, correctMarks: e.target.value }
                    })
                  }
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Negative Marks (-)</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={form.sectionalPattern.negativeMarking}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sectionalPattern: { ...form.sectionalPattern, negativeMarking: e.target.value }
                    })
                  }
                  style={inputStyle}
                />
              </div>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.sectionalPattern.noSectionSwitch}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sectionalPattern: { ...form.sectionalPattern, noSectionSwitch: e.target.checked }
                  })
                }
                style={{ accentColor: '#0284c7', width: 16, height: 16 }}
              />
              Strict sequential locking inside sectional tests (e.g. submit Part 1 before Part 2)
            </label>
          </section>

          {/* Sync toggle */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              fontSize: '0.84rem',
              fontWeight: 600,
              color: '#166534',
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              checked={form.syncExistingMocks}
              onChange={(e) => setForm({ ...form, syncExistingMocks: e.target.checked })}
              style={{ accentColor: '#059669', width: 16, height: 16 }}
            />
            <CheckCircle2 size={16} />
            <span>
              Sync updated timing, marking & rules to existing mocks matching this exam pattern (keeps all questions & answers untouched)
            </span>
          </label>

          {/* Footer Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-soft"
              style={{ fontWeight: 700 }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary"
              style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Save size={16} />
              <span>{saving ? 'Saving Pattern...' : isEditing ? 'Save Changes' : 'Create Exam Pattern'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
