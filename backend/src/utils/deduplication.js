import crypto from 'crypto';

/**
 * Normalizes question text to a canonical string for semantic fuzzy hashing.
 * Removes HTML markup, diagram image placeholders, punctuation, entity codes, and numbering.
 */
export function normalizeQuestionText(text) {
  if (!text) return '';
  return String(text)
    .replace(/<img[^>]*>/gi, '') // Strip image tags for text comparison
    .replace(/<[^>]+>/g, '') // Strip all other HTML tags
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&#39;|&quot;/gi, ' ') // Strip common entities
    .replace(/^Q\s*\.?\s*\d+\s*[:\-]?\s*/gi, '') // Strip leading "Q.1", "Q 1:" prefixes
    .replace(/[^\w\s\u0900-\u097F]/gi, ' ') // Preserve English, alphanumeric and Devanagari characters
    .replace(/\s+/g, ' ') // Collapse multiple whitespace to single space
    .trim()
    .toLowerCase();
}

/**
 * Generates an MD5 signature for a single question based on normalized statement & options.
 */
export function hashQuestion(question) {
  const statement = normalizeQuestionText(question.statementOnly || question.text || '');
  if (!statement) return '';

  // Also include normalized options if present
  let optsHash = '';
  if (Array.isArray(question.options) && question.options.length > 0) {
    optsHash = question.options.map(o => normalizeQuestionText(o)).sort().join('|');
  }

  return crypto
    .createHash('md5')
    .update(`${statement}:::${optsHash}`)
    .digest('hex');
}

/**
 * Extracts a set of unique question signatures from an array of questions.
 */
export function extractQuestionSignatures(questions = []) {
  const set = new Set();
  for (const q of questions) {
    const h = hashQuestion(q);
    if (h) set.add(h);
  }
  return Array.from(set);
}

/**
 * Normalizes a URL to its canonical form to detect duplicate links across varying queries or protocols.
 */
export function normalizeCanonicalUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url.trim());
    // Lowercase hostname and remove trailing slashes
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${cleanPath}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

/**
 * Computes a SHA-256 binary hash of a file buffer or text content.
 */
export function computeContentHash(content) {
  if (!content) return '';
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Creates a normalized deterministic exam slot key (e.g. "assistant-section-officer-aso__20260929__shift-1").
 */
export function createSlotKey(category, examDate, shift) {
  const slug = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cleanDate = (examDate || '').replace(/[\/\-]/g, '');
  return `${slug(category)}__${cleanDate}__${slug(shift)}`;
}

/**
 * Evaluates Question Set Overlap between a proposed candidate mock and an existing mock test.
 * 
 * Rules:
 * - Questions CAN legitimately repeat across mocks in the same category (e.g. repeated GK or common passages).
 * - But two mock tests must NOT have the exact same question pattern (>= 90% overlap threshold).
 */
export function compareQuestionSets(newSignatures = [], existingSignatures = [], threshold = 0.90) {
  if (!newSignatures.length || !existingSignatures.length) {
    return { overlapCount: 0, overlapRatio: 0, overlapPercentage: 0, isDuplicate: false };
  }

  const existingSet = new Set(existingSignatures);
  let overlapCount = 0;

  for (const sig of newSignatures) {
    if (existingSet.has(sig)) {
      overlapCount++;
    }
  }

  const baseCount = Math.min(newSignatures.length, existingSignatures.length);
  const overlapRatio = baseCount > 0 ? overlapCount / baseCount : 0;
  const overlapPercentage = Math.round(overlapRatio * 100);
  const isDuplicate = overlapRatio >= threshold;

  return {
    overlapCount,
    overlapRatio,
    overlapPercentage,
    isDuplicate
  };
}

/**
 * Multi-layer redundancy checker against existing mock tests in the database.
 * 
 * Checks in order:
 * 1. File Hash match (Exact file re-upload, even if renamed)
 * 2. Canonical Source URL match (Same response sheet link)
 * 3. Exam Slot Key match (Same category + exam date + shift)
 * 4. Deep Question Set Fingerprint overlap (Same pattern of questions >= 90%)
 */
export function findRedundantMock(candidateMock, existingMocks = [], threshold = 0.90) {
  if (!candidateMock || !Array.isArray(existingMocks) || existingMocks.length === 0) {
    return { isDuplicate: false };
  }

  const candidateType = candidateMock.mockType || 'FULL';
  const candidateSignatures = candidateMock.questionSignatures?.length > 0
    ? candidateMock.questionSignatures
    : extractQuestionSignatures(candidateMock.questions || []);

  for (const existing of existingMocks) {
    // Only compare mocks of the same type (Full Mock with Full Mock, Sectional with Sectional)
    const existingType = existing.mockType || 'FULL';
    if (candidateType !== existingType) continue;

    // Do not compare a mock against itself (e.g. during an intentional edit)
    if (candidateMock.id && existing.id === candidateMock.id) continue;

    // Check 1: File Content Hash (Exact identical file uploaded with different name)
    if (candidateMock.fileHash && existing.fileHash && candidateMock.fileHash === existing.fileHash) {
      return {
        isDuplicate: true,
        matchType: 'FILE_HASH',
        reason: `Identical file content detected. This file was already uploaded and published as "${existing.title}".`,
        existingMock: {
          id: existing.id,
          title: existing.title,
          category: existing.category,
          examDate: existing.examDate,
          shift: existing.shift,
          totalQuestions: existing.totalQuestions
        }
      };
    }

    // Check 2: Canonical Source URL
    if (candidateMock.sourceUrl && existing.sourceUrl) {
      const normCandidateUrl = normalizeCanonicalUrl(candidateMock.sourceUrl);
      const normExistingUrl = normalizeCanonicalUrl(existing.sourceUrl);
      if (normCandidateUrl && normCandidateUrl === normExistingUrl) {
        return {
          isDuplicate: true,
          matchType: 'SOURCE_URL',
          reason: `Identical source URL detected. This answer key was already processed as "${existing.title}".`,
          existingMock: {
            id: existing.id,
            title: existing.title,
            category: existing.category,
            examDate: existing.examDate,
            shift: existing.shift,
            totalQuestions: existing.totalQuestions
          }
        };
      }
    }

    // Check 3: Deterministic Exam Slot Key (Same exam, date, and shift)
    if (candidateMock.slotKey && existing.slotKey && candidateMock.slotKey === existing.slotKey) {
      return {
        isDuplicate: true,
        matchType: 'EXAM_SLOT',
        reason: `A mock test for this exact slot (${existing.category} — ${existing.examDate} ${existing.shift}) already exists as "${existing.title}".`,
        existingMock: {
          id: existing.id,
          title: existing.title,
          category: existing.category,
          examDate: existing.examDate,
          shift: existing.shift,
          totalQuestions: existing.totalQuestions
        }
      };
    }

    // Check 4: Deep Question Pattern Overlap in the Same Category
    // Questions can repeat across mocks (e.g. 5-30%), but >= 90% identical pattern indicates duplicate tests
    const existingSignatures = existing.questionSignatures?.length > 0
      ? existing.questionSignatures
      : extractQuestionSignatures(existing.questions || []);

    const overlap = compareQuestionSets(candidateSignatures, existingSignatures, threshold);

    if (overlap.isDuplicate) {
      return {
        isDuplicate: true,
        matchType: 'QUESTION_PATTERN_OVERLAP',
        overlapPercentage: overlap.overlapPercentage,
        overlapCount: overlap.overlapCount,
        reason: `High question duplication detected (${overlap.overlapPercentage}% overlap, ${overlap.overlapCount} shared questions) with existing mock "${existing.title}". Two mock tests in the same category cannot have the exact same question pattern.`,
        existingMock: {
          id: existing.id,
          title: existing.title,
          category: existing.category,
          examDate: existing.examDate,
          shift: existing.shift,
          totalQuestions: existing.totalQuestions,
          overlapPercentage: overlap.overlapPercentage
        }
      };
    }
  }

  return { isDuplicate: false };
}

export default {
  normalizeQuestionText,
  hashQuestion,
  extractQuestionSignatures,
  normalizeCanonicalUrl,
  computeContentHash,
  createSlotKey,
  compareQuestionSets,
  findRedundantMock
};
