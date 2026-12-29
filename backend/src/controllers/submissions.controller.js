import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';
import {
  parsePaperFromUrl,
  parseMockPdf,
  buildMockModels,
  buildMockModelsForMultiShift
} from '../utils/pdfParser.js';
import { normalizeCanonicalUrl, extractQuestionSignatures } from '../utils/deduplication.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SUBMISSIONS_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/submissions');
export const MAX_SUBMISSION_PDF_BYTES = 25 * 1024 * 1024; // 25MB

/**
 * Validates whether a string is a well-formed HTTP/HTTPS URL
 */
function isValidUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') return false;
  try {
    const url = new URL(urlString.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks PDF magic bytes (%PDF-) to reject spoofed non-PDF uploads
 */
function isPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function sanitizeDisplayFilename(name) {
  const base = path.basename(String(name || 'answer-key.pdf'));
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').replace(/\s+/g, ' ').trim();
  const safe = cleaned || 'answer-key.pdf';
  return safe.toLowerCase().endsWith('.pdf') ? safe.slice(0, 120) : `${safe.slice(0, 116)}.pdf`;
}

function sanitizeSubmission(sub) {
  if (!sub) return null;
  const { storedFileName, ...rest } = sub;
  return {
    ...rest,
    submissionType: rest.submissionType || (storedFileName ? 'PDF' : 'URL'),
    hasPdfFile: Boolean(storedFileName)
  };
}

function resolveStoredPdfPath(storedFileName) {
  if (!storedFileName || typeof storedFileName !== 'string') return null;
  const safeName = path.basename(storedFileName);
  if (safeName !== storedFileName || !/^[a-f0-9-]+\.pdf$/i.test(safeName)) return null;
  const resolved = path.resolve(SUBMISSIONS_UPLOAD_DIR, safeName);
  if (!resolved.startsWith(SUBMISSIONS_UPLOAD_DIR + path.sep)) return null;
  return resolved;
}

async function deleteStoredPdfSafely(storedFileName) {
  const fullPath = resolveStoredPdfPath(storedFileName);
  if (!fullPath) return;
  try {
    await fs.unlink(fullPath);
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      console.warn('[Submissions] Failed to delete stored PDF:', err?.code || 'unknown');
    }
  }
}

/**
 * 1. GET /api/submissions
 * Fetch all candidate missing paper key submissions with optional filtering
 */
export const getSubmissions = async (req, res) => {
  try {
    const { status, search } = req.query || {};
    const submissions = await db.getSubmissions({ status, search });
    return res.json({
      count: submissions.length,
      submissions: submissions.map(sanitizeSubmission)
    });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch mock submissions', err);
  }
};

/**
 * 2. GET /api/submissions/:id
 * Retrieve a single submission details
 */
export const getSubmissionById = async (req, res) => {
  try {
    const { id } = req.params;
    const submission = await db.getSubmissionById(id);

    if (!submission) {
      return res.status(404).json({ error: `Submission with ID "${id}" was not found.` });
    }

    return res.json({ submission: sanitizeSubmission(submission) });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch submission', err);
  }
};

/**
 * 2b. GET /api/submissions/:id/file
 * Admin-only inline view/download of an uploaded answer key PDF
 */
export const downloadSubmissionFile = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found.' });
    }

    if (sub.submissionType !== 'PDF' || !sub.storedFileName) {
      return res.status(404).json({ error: 'This submission does not have an uploaded PDF file.' });
    }

    const fullPath = resolveStoredPdfPath(sub.storedFileName);
    if (!fullPath) {
      return res.status(404).json({ error: 'Uploaded PDF file reference is invalid.' });
    }

    let fileBuffer;
    try {
      fileBuffer = await fs.readFile(fullPath);
    } catch (err) {
      if (err?.code === 'ENOENT') {
        return res.status(404).json({ error: 'Uploaded PDF file was not found on the server.' });
      }
      throw err;
    }

    const downloadName = sanitizeDisplayFilename(sub.originalFileName || `${sub.examTitle || 'answer-key'}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(fileBuffer);
  } catch (err) {
    return sendServerError(res, 'Failed to retrieve uploaded PDF file', err);
  }
};

/**
 * 3. POST /api/submissions
 * Submit a missing official question paper via either URL (JSON) or answer key PDF (multipart/form-data)
 */
export const createSubmission = async (req, res) => {
  let savedFileName = '';
  try {
    const { examTitle, examGroup, paperUrl, category, submittedBy, notes, submissionType } = req.body || {};
    const uploadedFile = req.file || null;

    const trimmedTitle = String(examTitle || '').trim();
    const trimmedUrl = String(paperUrl || '').trim();
    const requestedType = String(submissionType || '').trim().toUpperCase();
    const isPdfMode = Boolean(uploadedFile) || requestedType === 'PDF';

    if (!trimmedTitle || trimmedTitle.length < 3) {
      return res.status(400).json({
        error: 'Please provide a valid Examination / Post Title (minimum 3 characters).'
      });
    }

    const safeExamGroup =
      examGroup && typeof examGroup === 'string' && examGroup.trim()
        ? examGroup.trim().slice(0, 60)
        : '';
    const safeCategory =
      category && typeof category === 'string' && category.trim()
        ? category.trim().slice(0, 80)
        : 'General';
    const safeSubmittedBy =
      req.user?.name ||
      req.user?.email ||
      (submittedBy && typeof submittedBy === 'string' && submittedBy.trim() ? submittedBy.trim() : 'Anonymous Aspirant');
    const safeNotes = notes && typeof notes === 'string' ? notes.trim() : '';

    if (isPdfMode) {
      if (!uploadedFile || !uploadedFile.buffer || uploadedFile.buffer.length === 0) {
        return res.status(400).json({
          error: 'Please attach an answer key PDF file to upload.'
        });
      }

      if (uploadedFile.size > MAX_SUBMISSION_PDF_BYTES) {
        return res.status(413).json({
          error: 'PDF file is too large. Please upload a PDF smaller than 25 MB.'
        });
      }

      const lowerName = String(uploadedFile.originalname || '').toLowerCase();
      const mimeOk = !uploadedFile.mimetype || uploadedFile.mimetype === 'application/pdf' || uploadedFile.mimetype === 'application/octet-stream';
      if (!lowerName.endsWith('.pdf') || !mimeOk || !isPdfBuffer(uploadedFile.buffer)) {
        return res.status(400).json({
          error: 'Only valid PDF files (.pdf) are allowed.'
        });
      }

      const fileHash = crypto.createHash('sha256').update(uploadedFile.buffer).digest('hex');

      // Deduplicate pending PDF submissions by exact file hash
      const existingPending = await db.getSubmissions({ status: 'Pending Review' });
      const isDuplicatePdf = existingPending.some(s => s.fileHash && s.fileHash === fileHash);
      if (isDuplicatePdf) {
        return res.status(409).json({
          error: 'This exact answer key PDF has already been submitted and is currently pending review.'
        });
      }

      await fs.mkdir(SUBMISSIONS_UPLOAD_DIR, { recursive: true });
      savedFileName = `${crypto.randomUUID()}.pdf`;
      const targetPath = path.join(SUBMISSIONS_UPLOAD_DIR, savedFileName);
      await fs.writeFile(targetPath, uploadedFile.buffer, { flag: 'wx' });

      const sub = await db.createSubmission({
        examTitle: trimmedTitle,
        examName: trimmedTitle,
        submissionType: 'PDF',
        paperUrl: '',
        originalFileName: sanitizeDisplayFilename(uploadedFile.originalname),
        storedFileName: savedFileName,
        fileSizeBytes: uploadedFile.size || uploadedFile.buffer.length,
        fileMimeType: 'application/pdf',
        fileHash,
        examGroup: safeExamGroup,
        category: safeCategory,
        submittedBy: safeSubmittedBy,
        notes: safeNotes,
        status: 'Pending Review'
      });

      return res.status(201).json({
        message: 'Answer key PDF uploaded successfully! Our editorial team will verify and convert it into an interactive mock test.',
        submission: sanitizeSubmission(sub)
      });
    }

    if (!trimmedUrl || !isValidUrl(trimmedUrl)) {
      return res.status(400).json({
        error: 'Please provide a valid official URL (must start with http:// or https://), or switch to Upload PDF.'
      });
    }

    // 1. Check if paper URL is already digitized and live in the mocks catalog
    const alreadyLiveMock = await db.findMockBySourceUrl(trimmedUrl);
    if (alreadyLiveMock) {
      return res.status(409).json({
        error: `This exam paper has already been digitized and is live in our catalog as "${alreadyLiveMock.title}". You can attempt it right now!`,
        alreadyLive: true,
        mockId: alreadyLiveMock.id
      });
    }

    // 2. Canonical URL deduplication against existing pending submissions
    const canonicalSubmittedUrl = normalizeCanonicalUrl(trimmedUrl);
    const existing = await db.getSubmissions({ status: 'Pending Review' });
    const isDuplicate = existing.some(s => {
      if (!s.paperUrl) return false;
      return normalizeCanonicalUrl(s.paperUrl) === canonicalSubmittedUrl;
    });

    if (isDuplicate) {
      return res.status(409).json({
        error: 'This mock paper link has already been submitted and is currently pending review by our editorial team.'
      });
    }

    // 3. Save new submission cleanly with safe defaults
    const sub = await db.createSubmission({
      examTitle: trimmedTitle,
      examName: trimmedTitle,
      submissionType: 'URL',
      paperUrl: trimmedUrl,
      examGroup: safeExamGroup,
      category: safeCategory,
      submittedBy: safeSubmittedBy,
      notes: safeNotes,
      status: 'Pending Review'
    });

    return res.status(201).json({
      message: 'Mock paper URL submitted successfully! Our editorial team will verify and convert it into an interactive mock test.',
      submission: sanitizeSubmission(sub)
    });
  } catch (err) {
    if (savedFileName) {
      await deleteStoredPdfSafely(savedFileName);
    }
    return sendServerError(res, 'Failed to submit mock paper', err);
  }
};

async function parseSubmissionSource(sub) {
  if (sub.submissionType === 'PDF' && sub.storedFileName) {
    const fullPath = resolveStoredPdfPath(sub.storedFileName);
    if (!fullPath) {
      const e = new Error('Uploaded PDF file reference is invalid.');
      e.status = 400;
      throw e;
    }
    let pdfBuffer;
    try {
      pdfBuffer = await fs.readFile(fullPath);
    } catch (err) {
      if (err?.code === 'ENOENT') {
        const e = new Error('Uploaded PDF file is no longer available on the server.');
        e.status = 404;
        throw e;
      }
      throw err;
    }
    return parseMockPdf(pdfBuffer, sub.originalFileName || `${sub.examTitle || 'answer-key'}.pdf`);
  }

  if (!sub.paperUrl || !isValidUrl(sub.paperUrl)) {
    const e = new Error('Submission does not have a valid paper URL or uploaded PDF.');
    e.status = 400;
    throw e;
  }

  return parsePaperFromUrl(sub.paperUrl);
}

function getQuestionEditKey(shiftIndex, qIndex) {
  return `s${shiftIndex}_q${qIndex}`;
}

function buildQuestionFullText(statementOnly, passage) {
  const cleanStmt = String(statementOnly || '').trim();
  const cleanPassage = passage ? String(passage).trim() : '';
  if (cleanPassage) {
    return `Comprehension / Passage:\n${cleanPassage}\n\nQuestion:\n${cleanStmt}`;
  }
  return cleanStmt;
}

function applySingleQuestionOverride(q, editKey, override) {
  if (!override || typeof override !== 'object') {
    return {
      ...q,
      editKey,
      isEdited: false
    };
  }

  const nextPassage = override.passage !== undefined
    ? (override.passage ? String(override.passage).trim() : null)
    : (q.passage || null);
  const nextStatement = override.statementOnly !== undefined
    ? String(override.statementOnly).trim()
    : (q.statementOnly || q.text || '');
  const nextOptions = Array.isArray(override.options) && override.options.length > 0
    ? override.options.map((o) => String(o ?? '').trim())
    : (Array.isArray(q.options) ? q.options : []);
  const rawIdx = override.correctOptionIndex !== undefined ? Number(override.correctOptionIndex) : Number(q.correctOptionIndex || 0);
  const nextCorrectIdx = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < nextOptions.length
    ? rawIdx
    : 0;
  const nextText = buildQuestionFullText(nextStatement, nextPassage);

  const updated = {
    ...q,
    editKey,
    isEdited: true,
    passage: nextPassage,
    statementOnly: nextStatement,
    text: nextText,
    options: nextOptions,
    correctOptionIndex: nextCorrectIdx,
    correctOptionText: nextOptions[nextCorrectIdx] ?? ''
  };

  // Keep bilingual sub-objects synchronized if already present on the parsed question
  if (q.en && typeof q.en === 'object') {
    updated.en = {
      ...q.en,
      text: nextStatement,
      passage: nextPassage,
      options: nextOptions
    };
  }
  if (q.hi && typeof q.hi === 'object') {
    updated.hi = {
      ...q.hi,
      text: nextStatement,
      passage: nextPassage,
      options: nextOptions
    };
  }

  return updated;
}

function applyQuestionOverridesToList(questions, overrides, shiftIndex = 0) {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {};
  return (Array.isArray(questions) ? questions : []).map((q, idx) => {
    const editKey = getQuestionEditKey(shiftIndex, idx);
    return applySingleQuestionOverride(q, editKey, safeOverrides[editKey]);
  });
}

function summarizeSectionsWithCounts(questions, sectionOrder = []) {
  const map = new Map();
  sectionOrder.forEach((sec) => {
    if (sec && !map.has(sec)) {
      map.set(sec, { name: sec, count: 0, editedCount: 0 });
    }
  });
  questions.forEach((q) => {
    const name = q.section || 'General';
    if (!map.has(name)) {
      map.set(name, { name, count: 0, editedCount: 0 });
    }
    const entry = map.get(name);
    entry.count += 1;
    if (q.isEdited) entry.editedCount += 1;
  });
  return Array.from(map.values());
}

function slugifySectionKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function sanitizeSectionalPlan(rawPlan) {
  if (rawPlan === undefined || rawPlan === null) return null;
  if (!Array.isArray(rawPlan)) return [];
  const cleaned = [];
  for (const item of rawPlan) {
    if (!item || typeof item !== 'object') continue;
    const rawSources = Array.isArray(item.sourceSections)
      ? item.sourceSections
      : typeof item.section === 'string'
        ? [item.section]
        : [];
    const seen = new Set();
    const sourceSections = [];
    for (const s of rawSources) {
      const val = String(s || '').trim().slice(0, 120);
      if (val && !seen.has(val)) {
        seen.add(val);
        sourceSections.push(val);
      }
    }
    if (sourceSections.length === 0) continue;
    const rawName = String(item.name || '').trim().slice(0, 120);
    const name = rawName || sourceSections.join(' + ').slice(0, 120);
    cleaned.push({ name, sourceSections });
  }
  return cleaned;
}

/**
 * Builds custom sectional mocks strictly from the provided baseFullMock without mutating it.
 */
function buildSectionalMocksFromPlan(baseFullMock, sanitizedPlan, { linkParent = true } = {}) {
  const sourceQuestions = Array.isArray(baseFullMock?.questions) ? baseFullMock.questions : [];
  const totalPaperQs = Math.max(1, Number(baseFullMock?.totalQuestions) || sourceQuestions.length || 1);
  const fullDuration = Number(baseFullMock?.durationMinutes) || 120;
  const correctMarks = Number(baseFullMock?.markingScheme?.correct) || 1;
  const negativeMarks = baseFullMock?.markingScheme?.incorrect !== undefined
    ? Number(baseFullMock.markingScheme.incorrect)
    : -0.25;
  const usedSlugs = new Map();
  const result = [];

  for (const entry of sanitizedPlan) {
    const allowedSet = new Set(entry.sourceSections);
    const matched = sourceQuestions.filter((q) => allowedSet.has(String(q.section || 'General').trim() || 'General'));
    if (matched.length === 0) continue;

    const rawDuration = Math.round((fullDuration * matched.length) / totalPaperQs);
    const secDuration = Math.max(5, rawDuration || 20);
    const baseSlug = slugifySectionKey(entry.name);
    const seenCount = usedSlugs.get(baseSlug) || 0;
    usedSlugs.set(baseSlug, seenCount + 1);
    const slotSuffix = seenCount === 0 ? baseSlug : `${baseSlug}-${seenCount + 1}`;

    const copiedQuestions = matched.map((q, idx) => ({
      ...q,
      localQuestionNumber: idx + 1,
      section: entry.name,
      subject: entry.name,
      marks: correctMarks,
      negativeMarks: Math.abs(negativeMarks)
    }));

    result.push({
      id: `mock_${crypto.randomUUID()}`,
      title: `${baseFullMock.category} - ${entry.name} Sectional Test (${baseFullMock.shift} ${baseFullMock.examDate})`,
      category: baseFullMock.category,
      exam: baseFullMock.exam,
      examYear: baseFullMock.examYear,
      examDate: baseFullMock.examDate,
      shift: baseFullMock.shift,
      shiftTiming: baseFullMock.shiftTiming,
      slotKey: `${baseFullMock.slotKey}__${slotSuffix}`,
      fileHash: baseFullMock.fileHash || null,
      sourceUrl: baseFullMock.sourceUrl || null,
      questionSignatures: extractQuestionSignatures(copiedQuestions),
      mockType: 'SECTIONAL',
      durationMinutes: secDuration,
      totalQuestions: copiedQuestions.length,
      totalMarks: copiedQuestions.length * correctMarks,
      markingScheme: baseFullMock.markingScheme,
      sections: [entry.name],
      sourceSections: entry.sourceSections,
      parentMockId: linkParent ? baseFullMock.id : null,
      rules: {
        noSectionSwitch: true,
        sectionalTimer: false,
        timerMinutes: secDuration
      },
      isSolved: true,
      status: 'PENDING_REVIEW',
      isPublished: false,
      isLive: false,
      questions: copiedQuestions
    });
  }

  return result;
}

/**
 * 4. GET /api/submissions/:id/preview
 * Fetches/reads and parses the paper from the URL or uploaded PDF in preview mode for admin verification.
 * Returns ALL extracted questions (with any saved admin overrides applied) so admins can inspect every section.
 */
export const previewSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const parsedData = await parseSubmissionSource(sub);
    const overrides = sub.questionOverrides && typeof sub.questionOverrides === 'object' ? sub.questionOverrides : {};

    if (parsedData?.isMultiShift && Array.isArray(parsedData.shifts) && parsedData.shifts.length > 0) {
      const requestedShiftIdx = Math.max(0, Math.min(parsedData.shifts.length - 1, parseInt(req.query?.shiftIndex, 10) || 0));
      const activeShift = parsedData.shifts[requestedShiftIdx];
      const questionsList = applyQuestionOverridesToList(activeShift.questions || [], overrides, requestedShiftIdx);
      const { fullMock: previewFullMock } = buildMockModels({ ...activeShift, questions: questionsList }, { sourceUrl: sub.paperUrl || '' });
      const redundancy = await db.checkMockRedundancy(previewFullMock);
      const sections = activeShift.sections || [];
      const editedCount = Object.keys(overrides).length;

      return res.json({
        success: true,
        submission: sanitizeSubmission(sub),
        redundancy,
        preview: {
          isMultiShift: true,
          activeShiftIndex: requestedShiftIdx,
          totalShifts: parsedData.totalShifts || parsedData.shifts.length,
          shifts: parsedData.shifts.map((s, idx) => ({
            shiftIndex: idx,
            examDate: s.examDate,
            shift: s.shift,
            totalQuestions: (s.questions || []).length
          })),
          examName: parsedData.examName || previewFullMock.title,
          examDate: activeShift.examDate,
          shift: activeShift.shift,
          shiftTiming: activeShift.shiftTiming,
          totalQuestions: questionsList.length,
          allShiftsTotalQuestions: parsedData.totalQuestions || questionsList.length,
          editedCount,
          sectionsCount: sections.length,
          sections,
          sectionsWithCounts: summarizeSectionsWithCounts(questionsList, sections),
          subjectGroups: activeShift.subjectGroups || [],
          category: previewFullMock.category,
          comprehensionCount: questionsList.filter(q => q.passage).length,
          diagramCount: questionsList.filter(q => (q.text || '').includes('<img')).length,
          questions: questionsList,
          sampleQuestions: questionsList.slice(0, 4)
        }
      });
    }

    if (!parsedData || !Array.isArray(parsedData.questions) || parsedData.questions.length === 0) {
      return res.status(422).json({
        error: 'Unable to extract questions from the submitted document. Please ensure it is a valid TCS iON / DigiALM answer key or readable PDF.'
      });
    }

    const questionsList = applyQuestionOverridesToList(parsedData.questions || [], overrides, 0);

    // Dynamic category and mock structure resolution via buildMockModels
    const { fullMock: previewFullMock } = buildMockModels({ ...parsedData, questions: questionsList }, { sourceUrl: sub.paperUrl || '' });

    // Check redundancy against existing mocks in catalog (File Hash, URL, Slot Key, Question Fingerprints)
    const redundancy = await db.checkMockRedundancy(previewFullMock);
    const sections = parsedData.sections || [];
    const editedCount = Object.keys(overrides).length;

    return res.json({
      success: true,
      submission: sanitizeSubmission(sub),
      redundancy,
      preview: {
        examName: parsedData.examName || previewFullMock.title,
        examDate: parsedData.examDate,
        shift: parsedData.shift,
        shiftTiming: parsedData.shiftTiming,
        totalQuestions: questionsList.length,
        editedCount,
        sectionsCount: sections.length,
        sections,
        sectionsWithCounts: summarizeSectionsWithCounts(questionsList, sections),
        subjectGroups: parsedData.subjectGroups || [],
        category: previewFullMock.category,
        comprehensionCount: questionsList.filter(q => q.passage).length,
        diagramCount: questionsList.filter(q => (q.text || '').includes('<img')).length,
        questions: questionsList,
        sampleQuestions: questionsList.slice(0, 4)
      }
    });
  } catch (err) {
    if (err?.status === 400 || err?.status === 404) {
      return res.status(err.status).json({ error: err.message });
    }
    return sendServerError(res, 'Failed to analyze submitted paper document.', err, 502);
  }
};

/**
 * 4b. PATCH /api/submissions/:id/questions/:editKey
 * Persists an admin edit to a parsed question/option/answer key before approving the submission.
 */
export const updateSubmissionQuestion = async (req, res) => {
  try {
    const { id, editKey } = req.params;
    if (!editKey || !/^s\d+_q\d+$/.test(editKey)) {
      return res.status(400).json({ error: 'Invalid question edit key.' });
    }

    const sub = await db.getSubmissionById(id);
    if (!sub) {
      return res.status(404).json({ error: 'Submission not found.' });
    }

    const { statementOnly, passage, options, correctOptionIndex, reset } = req.body || {};
    const existingOverrides = sub.questionOverrides && typeof sub.questionOverrides === 'object'
      ? { ...sub.questionOverrides }
      : {};

    if (reset) {
      delete existingOverrides[editKey];
      const updated = await db.updateSubmission(id, { questionOverrides: existingOverrides });
      return res.json({
        success: true,
        editKey,
        reset: true,
        editedCount: Object.keys(existingOverrides).length,
        submission: sanitizeSubmission(updated)
      });
    }

    const cleanStatement = String(statementOnly ?? '').trim();
    if (!cleanStatement) {
      return res.status(400).json({ error: 'Question text cannot be empty.' });
    }

    if (!Array.isArray(options) || options.length < 2) {
      return res.status(400).json({ error: 'Please provide at least 2 options.' });
    }

    const cleanOptions = options.map((opt) => String(opt ?? '').trim());
    if (cleanOptions.some((opt) => !opt)) {
      return res.status(400).json({ error: 'All options must be non-empty.' });
    }

    const ansIdx = Number(correctOptionIndex);
    if (!Number.isInteger(ansIdx) || ansIdx < 0 || ansIdx >= cleanOptions.length) {
      return res.status(400).json({ error: 'Please select a valid correct answer option.' });
    }

    const cleanPassage = passage !== undefined && passage !== null && String(passage).trim()
      ? String(passage).trim()
      : null;

    existingOverrides[editKey] = {
      statementOnly: cleanStatement,
      passage: cleanPassage,
      options: cleanOptions,
      correctOptionIndex: ansIdx,
      editedAt: new Date().toISOString(),
      editedBy: req.user?.email || req.user?.name || 'Admin'
    };

    const updated = await db.updateSubmission(id, { questionOverrides: existingOverrides });

    return res.json({
      success: true,
      message: 'Question edit saved. It will be applied when you approve this submission.',
      editKey,
      override: existingOverrides[editKey],
      editedCount: Object.keys(existingOverrides).length,
      submission: sanitizeSubmission(updated)
    });
  } catch (err) {
    return sendServerError(res, 'Failed to save question edit', err);
  }
};

/**
 * 5. POST /api/submissions/:id/approve
 * Approves the submission (URL or uploaded PDF), applies any saved admin question edits, generates mocks, and publishes to MongoDB.
 */
export const approveSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const {
      allowOverwrite,
      category: customCategory,
      examGroup: customExamGroup,
      exam: customExam,
      examTitle,
      examDate,
      shift,
      createFullMock: rawCreateFullMock,
      createSectionals: rawCreateSectionals,
      sectionalPlan: rawSectionalPlan
    } = req.body || {};

    const createFullMock = rawCreateFullMock === undefined ? true : Boolean(rawCreateFullMock);
    const createSectionals = rawCreateSectionals === undefined ? true : Boolean(rawCreateSectionals);
    const sanitizedPlan = sanitizeSectionalPlan(rawSectionalPlan);

    if (!createFullMock && !createSectionals) {
      return res.status(400).json({
        error: 'Please select at least Full Mock or Sectional Tests to approve.'
      });
    }

    if (createSectionals && sanitizedPlan !== null && sanitizedPlan.length === 0) {
      return res.status(400).json({
        error: 'Please select at least one section for sectional tests, or uncheck Create Sectional Tests.'
      });
    }

    const parsedData = await parseSubmissionSource(sub);
    const overridesMap = sub.questionOverrides && typeof sub.questionOverrides === 'object' ? sub.questionOverrides : {};
    const adminIdentity = req.user?.email || req.user?.name || 'Admin';
    const resolvedExam = String(customExamGroup || customExam || sub.examGroup || '').trim().slice(0, 60);
    const resolvedCategory =
      customCategory && typeof customCategory === 'string' && customCategory.trim()
        ? customCategory.trim().slice(0, 80)
        : sub.category &&
          typeof sub.category === 'string' &&
          sub.category.trim() &&
          sub.category.trim().toLowerCase() !== 'general'
          ? sub.category.trim().slice(0, 80)
          : '';

    // Handle multi-shift compilation PDFs
    if (parsedData?.isMultiShift && Array.isArray(parsedData.shifts) && parsedData.shifts.length > 0) {
      const patchedMultiShift = {
        ...parsedData,
        shifts: parsedData.shifts.map((s, sIdx) => ({
          ...s,
          questions: applyQuestionOverridesToList(s.questions || [], overridesMap, sIdx)
        }))
      };
      const overrides = {
        sourceUrl: sub.paperUrl || '',
        ...(resolvedExam ? { exam: resolvedExam } : {}),
        ...(resolvedCategory ? { category: resolvedCategory } : {})
      };
      const { allFullMocks, allSectionalMocks } = buildMockModelsForMultiShift(patchedMultiShift, overrides);
      const finalFullMocks = createFullMock ? allFullMocks : [];
      let finalSectionalMocks = [];
      if (createSectionals) {
        if (sanitizedPlan !== null) {
          allFullMocks.forEach((fm) => {
            finalSectionalMocks.push(...buildSectionalMocksFromPlan(fm, sanitizedPlan, { linkParent: createFullMock }));
          });
        } else {
          finalSectionalMocks = allSectionalMocks.map((sm) => ({
            ...sm,
            parentMockId: createFullMock ? sm.parentMockId : null
          }));
        }
      }
      const allMocksToSave = [...finalFullMocks, ...finalSectionalMocks];

      if (allMocksToSave.length === 0) {
        return res.status(400).json({
          error: 'No matching questions found for the selected sections.'
        });
      }

      await Promise.all(
        allMocksToSave.map(m =>
          db.saveMock({
            ...m,
            status: 'PUBLISHED',
            isPublished: true,
            isLive: true,
            verifiedAt: new Date(),
            verifiedBy: adminIdentity,
            sourceType: 'SUBMISSION'
          })
        )
      );

      const primaryMock = finalFullMocks[0] || finalSectionalMocks[0];
      const updatedSub = await db.updateSubmissionStatus(id, 'Approved', {
        approvedAt: new Date(),
        generatedMockIds: allMocksToSave.map(m => m.id),
        examName: parsedData.examName || sub.examTitle,
        examGroup: resolvedExam || primaryMock?.exam || sub.examGroup || '',
        category: primaryMock?.category || sub.category
      });

      return res.json({
        success: true,
        message: `Multi-shift PDF approved! Published ${finalFullMocks.length} Full Mock(s) and ${finalSectionalMocks.length} Sectional Mock(s).`,
        category: primaryMock?.category || sub.category,
        fullMock: finalFullMocks[0] || null,
        sectionalMocks: finalSectionalMocks,
        submission: sanitizeSubmission(updatedSub)
      });
    }

    if (!parsedData || !Array.isArray(parsedData.questions) || parsedData.questions.length === 0) {
      return res.status(422).json({
        error: 'Unable to extract questions from the submitted document. Please ensure it is a valid TCS iON / DigiALM answer key or readable PDF.'
      });
    }

    const patchedQuestions = applyQuestionOverridesToList(parsedData.questions || [], overridesMap, 0);

    // Build 1 Full Mock + Sectional Mocks with dynamic category resolution and admin edits applied
    // Note: fullMock is NEVER modified by sectionalPlan renames/merges/filtering
    const overrides = {
      sourceUrl: sub.paperUrl || '',
      ...(resolvedExam ? { exam: resolvedExam } : {}),
      ...(resolvedCategory ? { category: resolvedCategory } : {}),
      ...(examTitle && typeof examTitle === 'string' ? { examName: examTitle.trim() } : {}),
      ...(examDate && typeof examDate === 'string' ? { examDate: examDate.trim() } : {}),
      ...(shift && typeof shift === 'string' ? { shift: shift.trim() } : {})
    };

    const { fullMock, sectionalMocks } = buildMockModels({ ...parsedData, questions: patchedQuestions }, overrides);

    let finalSectionalMocks = [];
    if (createSectionals) {
      if (sanitizedPlan !== null) {
        finalSectionalMocks = buildSectionalMocksFromPlan(fullMock, sanitizedPlan, { linkParent: createFullMock });
      } else {
        finalSectionalMocks = (sectionalMocks || []).map((sm) => ({
          ...sm,
          parentMockId: createFullMock ? sm.parentMockId : null
        }));
      }
    }

    if (!createFullMock && finalSectionalMocks.length === 0) {
      return res.status(400).json({
        error: 'No matching questions found for the selected sectional test(s).'
      });
    }

    // Multi-tier Redundancy Check applies when creating the Full Mock
    if (createFullMock) {
      const redundancy = await db.checkMockRedundancy(fullMock);

      if (redundancy.isDuplicate && !allowOverwrite) {
        const existingMockId = redundancy.existingMock?.id || fullMock.id;
        const updatedSub = await db.updateSubmissionStatus(id, 'Approved', {
          approvedAt: new Date(),
          generatedMockIds: [existingMockId],
          examName: redundancy.existingMock?.title || fullMock.title,
          category: redundancy.existingMock?.category || fullMock.category,
          redundancyNote: redundancy.reason
        });

        return res.json({
          success: true,
          isDuplicateHandled: true,
          message: `Submission approved! Linked to existing live mock "${redundancy.existingMock?.title || fullMock.title}" (duplicate mock creation avoided).`,
          category: redundancy.existingMock?.category || fullMock.category,
          fullMock: redundancy.existingMock || fullMock,
          sectionalMocks: [],
          submission: sanitizeSubmission(updatedSub)
        });
      }

      await db.saveMock({
        ...fullMock,
        status: 'PUBLISHED',
        isPublished: true,
        isLive: true,
        verifiedAt: new Date(),
        verifiedBy: adminIdentity,
        sourceType: 'SUBMISSION'
      });
    }

    if (finalSectionalMocks.length > 0) {
      await Promise.all(
        finalSectionalMocks.map(secMock =>
          db.saveMock({
            ...secMock,
            status: 'PUBLISHED',
            isPublished: true,
            isLive: true,
            verifiedAt: new Date(),
            verifiedBy: adminIdentity,
            sourceType: 'SUBMISSION'
          })
        )
      );
    }

    const allGeneratedIds = [
      ...(createFullMock ? [fullMock.id] : []),
      ...finalSectionalMocks.map(s => s.id)
    ];
    const updatedSub = await db.updateSubmissionStatus(id, 'Approved', {
      approvedAt: new Date(),
      generatedMockIds: allGeneratedIds,
      examName: fullMock.title,
      category: fullMock.category
    });

    const summaryParts = [];
    if (createFullMock) {
      summaryParts.push(`1 Full Mock (${fullMock.durationMinutes} min, ${fullMock.totalQuestions} Qs)`);
    }
    if (finalSectionalMocks.length > 0) {
      summaryParts.push(`${finalSectionalMocks.length} Sectional Mock${finalSectionalMocks.length === 1 ? '' : 's'}`);
    }

    return res.json({
      success: true,
      message: `Submission approved! Successfully generated ${summaryParts.join(' and ')} under "${fullMock.category}".`,
      category: fullMock.category,
      fullMock: createFullMock
        ? {
            id: fullMock.id,
            title: fullMock.title,
            durationMinutes: fullMock.durationMinutes,
            totalQuestions: fullMock.totalQuestions,
            category: fullMock.category
          }
        : null,
      sectionalMocks: finalSectionalMocks.map(s => ({
        id: s.id,
        title: s.title,
        durationMinutes: s.durationMinutes,
        totalQuestions: s.totalQuestions,
        category: s.category
      })),
      submission: sanitizeSubmission(updatedSub)
    });
  } catch (err) {
    if (err?.status === 400 || err?.status === 404) {
      return res.status(err.status).json({ error: err.message });
    }
    return sendServerError(res, 'Failed to approve and transform submission.', err);
  }
};

/**
 * 6. POST /api/submissions/:id/reject
 * If admin rejects, permanently remove the submission and any uploaded PDF file
 */
export const rejectSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const sub = await db.getSubmissionById(id);

    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    await deleteStoredPdfSafely(sub.storedFileName);
    await db.deleteSubmission(id);

    return res.json({
      success: true,
      message: `Submission for "${sub.examTitle || sub.examName || 'Paper'}" was rejected and permanently removed.`,
      deletedId: id
    });
  } catch (err) {
    return sendServerError(res, 'Failed to reject submission', err);
  }
};

/**
 * 7. DELETE /api/submissions/:id
 * Delete submission directly and clean up any stored PDF file
 */
export const deleteSubmission = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await db.deleteSubmission(id);

    if (!deleted) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    await deleteStoredPdfSafely(deleted.storedFileName);

    return res.json({
      success: true,
      message: 'Submission deleted successfully.',
      id
    });
  } catch (err) {
    return sendServerError(res, 'Failed to delete submission', err);
  }
};

/**
 * 8. PATCH /api/submissions/:id
 * Update status with backward-compatibility for direct action routes
 */
export const updateSubmissionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status) {
      return res.status(400).json({ error: 'Status is required.' });
    }

    const normalizedStatus = String(status).toLowerCase();

    if (normalizedStatus === 'approved' || normalizedStatus === 'approve') {
      return approveSubmission(req, res);
    }

    if (normalizedStatus === 'rejected' || normalizedStatus === 'reject') {
      return rejectSubmission(req, res);
    }

    const sub = await db.updateSubmissionStatus(id, status);
    if (!sub) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    return res.json({ message: 'Submission status updated', submission: sanitizeSubmission(sub) });
  } catch (err) {
    return sendServerError(res, 'Failed to update submission status', err);
  }
};

export default {
  getSubmissions,
  getSubmissionById,
  downloadSubmissionFile,
  createSubmission,
  previewSubmission,
  updateSubmissionQuestion,
  approveSubmission,
  rejectSubmission,
  deleteSubmission,
  updateSubmissionStatus
};
