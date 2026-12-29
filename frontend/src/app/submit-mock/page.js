'use client';

import React, { useState, useRef, useId } from 'react';
import Link from 'next/link';
import {
  Link2,
  FileText,
  UploadCloud,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  X
} from 'lucide-react';
import { fetchApi } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ALL_EXAM_GROUPS } from '../../utils/categories';
import RequireAuth from '../../components/RequireAuth';

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
const EXAM_GROUP_SUGGESTIONS = ALL_EXAM_GROUPS.filter((g) => g.key !== 'ALL');

function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SubmitMockPage() {
  const { user } = useAuth();
  const formHeadingId = useId();
  const titleId = useId();
  const examGroupId = useId();
  const examGroupListId = useId();
  const categoryId = useId();
  const modeUrlId = useId();
  const modePdfId = useId();
  const urlInputId = useId();
  const urlHintId = useId();
  const pdfInputId = useId();
  const pdfHintId = useId();
  const submittedById = useId();
  const notesId = useId();
  const errorId = useId();

  const titleRef = useRef(null);
  const examGroupRef = useRef(null);
  const urlRef = useRef(null);
  const pdfRef = useRef(null);

  const [examTitle, setExamTitle] = useState('');
  const [examGroup, setExamGroup] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [submissionMode, setSubmissionMode] = useState('url'); // 'url' | 'pdf'
  const [paperUrl, setPaperUrl] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submittedBy, setSubmittedBy] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submittedType, setSubmittedType] = useState('url');
  const [error, setError] = useState('');
  const [invalidField, setInvalidField] = useState('');

  const clearError = () => {
    if (error) setError('');
    if (invalidField) setInvalidField('');
  };

  const validateAndSelectPdf = (file) => {
    if (!file) return false;
    const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
    const isPdfMime = !file.type || file.type === 'application/pdf' || file.type === 'application/octet-stream';
    if (!isPdfExt || !isPdfMime) {
      setError('Please select a valid PDF file (.pdf).');
      setInvalidField('pdf');
      return false;
    }
    if (file.size === 0) {
      setError('The selected PDF file is empty. Please choose a valid answer key PDF.');
      setInvalidField('pdf');
      return false;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError(`PDF file is too large (${formatFileSize(file.size)}). Maximum allowed size is 25 MB.`);
      setInvalidField('pdf');
      return false;
    }
    clearError();
    setPdfFile(file);
    return true;
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && !validateAndSelectPdf(file)) {
      e.target.value = '';
    }
  };

  const handleRemovePdf = () => {
    setPdfFile(null);
    clearError();
    if (pdfRef.current) pdfRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      setSubmissionMode('pdf');
      validateAndSelectPdf(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = examTitle.trim();
    const trimmedExamGroup = examGroup.trim();
    const trimmedCategory = categoryName.trim();

    if (!trimmedExamGroup || trimmedExamGroup.length < 2) {
      setError('Please enter an Exam Name (e.g. DSSSB, SSC, Railways, Banking, or a new exam name).');
      setInvalidField('examGroup');
      examGroupRef.current?.focus();
      return;
    }

    if (!trimmedTitle || trimmedTitle.length < 3) {
      setError('Please provide a valid Examination / Post Name (at least 3 characters).');
      setInvalidField('title');
      titleRef.current?.focus();
      return;
    }

    const submitter = user?.name || submittedBy.trim() || 'Aspirant';

    if (submissionMode === 'pdf') {
      if (!pdfFile) {
        setError('Please attach an answer key PDF file, or switch to Official URL.');
        setInvalidField('pdf');
        pdfRef.current?.focus();
        return;
      }
    } else {
      const trimmedUrl = paperUrl.trim();
      let urlValid = false;
      try {
        const parsed = new URL(trimmedUrl);
        urlValid = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        urlValid = false;
      }
      if (!trimmedUrl || !urlValid) {
        setError('Please enter a valid official URL starting with http:// or https://, or switch to Upload PDF.');
        setInvalidField('url');
        urlRef.current?.focus();
        return;
      }
    }

    clearError();
    setLoading(true);

    try {
      if (submissionMode === 'pdf') {
        const formData = new FormData();
        formData.append('examTitle', trimmedTitle);
        formData.append('examGroup', trimmedExamGroup);
        formData.append('submissionType', 'PDF');
        formData.append('category', trimmedCategory);
        formData.append('submittedBy', submitter);
        formData.append('notes', notes.trim());
        formData.append('pdf', pdfFile);

        await fetchApi('/submissions', {
          method: 'POST',
          body: formData
        });
      } else {
        await fetchApi('/submissions', {
          method: 'POST',
          body: JSON.stringify({
            examTitle: trimmedTitle,
            examGroup: trimmedExamGroup,
            submissionType: 'URL',
            paperUrl: paperUrl.trim(),
            category: trimmedCategory,
            submittedBy: submitter,
            notes: notes.trim()
          })
        });
      }

      setSubmittedType(submissionMode);
      setSuccess(true);
      setExamTitle('');
      setExamGroup('');
      setCategoryName('');
      setPaperUrl('');
      setPdfFile(null);
      if (pdfRef.current) pdfRef.current.value = '';
      setNotes('');
    } catch (err) {
      setError(
        err.message ||
          (submissionMode === 'pdf'
            ? 'Failed to upload answer key PDF. Please verify your connection.'
            : 'Failed to submit mock URL. Please verify your connection.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <RequireAuth
      message="Login required"
      subMessage="Sign in or register to submit a missing mock paper"
    >
      <div className="section">
      <div className="container">
        <div className="section-heading">
          <h2 id={formHeadingId} className="submit-mock-heading">
            Missing a Mock Paper?
          </h2>
          <p>
            Have an official question paper link or answer key PDF from a recent DSSSB, SSC, or Railway exam? Submit either a URL or a PDF here. Our academic editorial team will verify, digitize, and convert it into a bilingual interactive mock test for the community.
          </p>
        </div>

        <div className="clay-card submit-mock-card" style={{ maxWidth: 740, margin: '0 auto', padding: 36 }}>
          {success ? (
            <div role="status" aria-live="polite" style={{ textAlign: 'center', padding: '30px 10px' }}>
              <CheckCircle2 size={56} color="#059669" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--text-main)', fontWeight: 800 }}>
                Thank You for Contributing!
              </h3>
              <p style={{ maxWidth: 480, margin: '12px auto 24px', color: 'var(--text-muted)' }}>
                {submittedType === 'pdf'
                  ? 'Your answer key PDF has been uploaded into our editorial ingestion pipeline. Once verified, it will be added to the official catalog with full bilingual explanations and rank metrics.'
                  : 'Your exam paper URL has been logged into our editorial ingestion pipeline. Once verified, it will be added to the official catalog with full bilingual explanations and rank metrics.'}
              </p>

              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSuccess(false)}
                  className="btn btn-soft btn-sm"
                >
                  Submit Another Paper
                </button>
                <Link href="/" className="btn btn-primary btn-sm">
                  <span>Browse Current Mocks</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              method="POST"
              aria-labelledby={formHeadingId}
              noValidate
              style={{ display: 'grid', gap: 20 }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                <div className="form-field">
                  <label htmlFor={examGroupId}>
                    Exam Name <span aria-hidden="true" style={{ color: '#e11d48' }}>*</span>
                  </label>
                  <input
                    ref={examGroupRef}
                    id={examGroupId}
                    name="examGroup"
                    type="text"
                    list={examGroupListId}
                    placeholder="e.g. DSSSB, SSC, Railways, CTET..."
                    value={examGroup}
                    onChange={(e) => {
                      setExamGroup(e.target.value);
                      if (invalidField === 'examGroup') clearError();
                    }}
                    aria-invalid={invalidField === 'examGroup' ? 'true' : 'false'}
                    aria-describedby={invalidField === 'examGroup' ? errorId : undefined}
                    required
                    minLength={2}
                    maxLength={60}
                    enterKeyHint="next"
                  />
                  <datalist id={examGroupListId}>
                    {EXAM_GROUP_SUGGESTIONS.map((g) => (
                      <option key={g.key} value={g.key}>{g.label}</option>
                    ))}
                  </datalist>
                  <span className="form-hint">
                    Pick an existing exam or enter a new exam name.
                  </span>
                </div>

                <div className="form-field">
                  <label htmlFor={categoryId}>
                    Category / Post (Optional)
                  </label>
                  <input
                    id={categoryId}
                    name="category"
                    type="text"
                    placeholder="e.g. ASO, TGT, PGT, CGL Tier-1"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    maxLength={80}
                    enterKeyHint="next"
                  />
                  <span className="form-hint">
                    Leave blank to auto-detect from the answer key PDF / URL.
                  </span>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor={titleId}>
                  Paper / Shift Title <span aria-hidden="true" style={{ color: '#e11d48' }}>*</span>
                </label>
                <input
                  ref={titleRef}
                  id={titleId}
                  name="examTitle"
                  type="text"
                  placeholder="e.g. DSSSB Assistant Section Officer (ASO) 2026 Shift 1"
                  value={examTitle}
                  onChange={(e) => {
                    setExamTitle(e.target.value);
                    if (invalidField === 'title') clearError();
                  }}
                  aria-invalid={invalidField === 'title' ? 'true' : 'false'}
                  aria-describedby={invalidField === 'title' ? errorId : undefined}
                  required
                  minLength={3}
                  enterKeyHint="next"
                />
              </div>

              <fieldset className="submission-mode-fieldset">
                <legend className="submission-mode-legend">
                  Submit Answer Key Via <span aria-hidden="true" style={{ color: '#e11d48' }}>*</span>
                </legend>
                <div className="submission-mode-group">
                  <span
                    className={`submission-mode-thumb ${submissionMode === 'pdf' ? 'is-pdf' : 'is-url'}`}
                    aria-hidden="true"
                  />

                  <div className={`submission-mode-option ${submissionMode === 'url' ? 'is-active is-url' : ''}`}>
                    <input
                      id={modeUrlId}
                      type="radio"
                      name="submissionMode"
                      value="url"
                      checked={submissionMode === 'url'}
                      onChange={() => {
                        setSubmissionMode('url');
                        clearError();
                      }}
                      className="submission-mode-radio"
                    />
                    <label htmlFor={modeUrlId} className="submission-mode-label">
                      <Link2 size={17} aria-hidden="true" />
                      <span>Official URL / Link</span>
                    </label>
                  </div>

                  <div className={`submission-mode-option ${submissionMode === 'pdf' ? 'is-active is-pdf' : ''}`}>
                    <input
                      id={modePdfId}
                      type="radio"
                      name="submissionMode"
                      value="pdf"
                      checked={submissionMode === 'pdf'}
                      onChange={() => {
                        setSubmissionMode('pdf');
                        clearError();
                      }}
                      className="submission-mode-radio"
                    />
                    <label htmlFor={modePdfId} className="submission-mode-label">
                      <UploadCloud size={17} aria-hidden="true" />
                      <span>Upload Answer Key PDF</span>
                    </label>
                  </div>
                </div>
              </fieldset>

              {submissionMode === 'url' ? (
                <div key="url-panel" className="form-field submission-panel-enter">
                  <label htmlFor={urlInputId}>
                    Official Question Paper or Response Sheet Link (URL) <span aria-hidden="true" style={{ color: '#e11d48' }}>*</span>
                  </label>
                  <span id={urlHintId} className="form-hint">
                    Paste a direct https:// link (DigiALM, official board website, or Google Drive PDF link).
                  </span>
                  <div style={{ position: 'relative' }}>
                    <input
                      ref={urlRef}
                      id={urlInputId}
                      name="paperUrl"
                      type="url"
                      placeholder="https://dsssb.delhi.gov.in/answerkeys/... or Google Drive / PDF link"
                      value={paperUrl}
                      onChange={(e) => {
                        setPaperUrl(e.target.value);
                        if (invalidField === 'url') clearError();
                      }}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={invalidField === 'url' ? 'true' : 'false'}
                      aria-describedby={invalidField === 'url' ? `${urlHintId} ${errorId}` : urlHintId}
                      required
                      style={{ paddingLeft: 40 }}
                      enterKeyHint="next"
                    />
                    <Link2
                      size={16}
                      aria-hidden="true"
                      style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#4f46e5', pointerEvents: 'none' }}
                    />
                  </div>
                </div>
              ) : (
                <div key="pdf-panel" className="form-field submission-panel-enter">
                  <label htmlFor={pdfInputId}>
                    Answer Key / Question Paper PDF <span aria-hidden="true" style={{ color: '#e11d48' }}>*</span>
                  </label>
                  <span id={pdfHintId} className="form-hint">
                    Upload a single PDF file (.pdf), maximum 25 MB.
                  </span>

                  <input
                    ref={pdfRef}
                    id={pdfInputId}
                    name="pdf"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileChange}
                    aria-invalid={invalidField === 'pdf' ? 'true' : 'false'}
                    aria-describedby={invalidField === 'pdf' ? `${pdfHintId} ${errorId}` : pdfHintId}
                    className="pdf-file-input"
                  />

                  {pdfFile ? (
                    <div className="pdf-selected-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <div className="pdf-selected-icon" aria-hidden="true">
                          <FileText size={20} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="pdf-selected-name">{pdfFile.name}</div>
                          <div className="pdf-selected-meta">
                            PDF Document &bull; {formatFileSize(pdfFile.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePdf}
                        className="pdf-remove-btn"
                        aria-label={`Remove selected file ${pdfFile.name}`}
                      >
                        <X size={16} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ) : (
                    <label
                      htmlFor={pdfInputId}
                      className={`pdf-dropzone ${isDragging ? 'is-dragging' : ''} ${invalidField === 'pdf' ? 'is-invalid' : ''}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                    >
                      <div className="pdf-dropzone-icon" aria-hidden="true">
                        <UploadCloud size={26} />
                      </div>
                      <div className="pdf-dropzone-title">
                        Drag &amp; drop your answer key PDF here, or <span className="pdf-dropzone-link">browse files</span>
                      </div>
                      <div className="pdf-dropzone-sub">
                        Supports official TCS iON, DSSSB, SSC, and Railway answer key PDFs (max 25 MB)
                      </div>
                    </label>
                  )}
                </div>
              )}

              {!user && (
                <div className="form-field">
                  <label htmlFor={submittedById}>Your Name / Email (Optional)</label>
                  <input
                    id={submittedById}
                    name="submittedBy"
                    type="text"
                    placeholder="e.g. Aman or aman@gmail.com"
                    value={submittedBy}
                    onChange={(e) => setSubmittedBy(e.target.value)}
                    autoComplete="name"
                    enterKeyHint="next"
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor={notesId}>Additional Notes / Exam Date &amp; Shift Info</label>
                <textarea
                  id={notesId}
                  name="notes"
                  placeholder="Mention exam date, shift timings, or any specific questions that candidates found tricky..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{ minHeight: 90 }}
                />
              </div>

              {error && (
                <div
                  id={errorId}
                  role="alert"
                  aria-live="assertive"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'rgba(225, 29, 72, 0.08)',
                    border: '1px solid rgba(225, 29, 72, 0.3)',
                    color: '#be123c',
                    fontSize: '0.86rem',
                    fontWeight: 600
                  }}
                >
                  <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 6, minHeight: 48 }}
              >
                <Send size={16} aria-hidden="true" />
                <span>
                  {loading
                    ? submissionMode === 'pdf'
                      ? 'Uploading PDF...'
                      : 'Submitting...'
                    : submissionMode === 'pdf'
                    ? 'Submit Answer Key PDF for Review →'
                    : 'Submit Exam URL for Review →'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
      </div>
    </RequireAuth>
  );
}
