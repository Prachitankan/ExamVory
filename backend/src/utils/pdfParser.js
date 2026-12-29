import crypto from 'crypto';
import { createRequire } from 'module';
import { computeContentHash, createSlotKey, extractQuestionSignatures } from './deduplication.js';
import { redactSensitiveText } from '../config/security.js';
const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');

/**
 * Standard Multi-Exam Subject Mapping & Canonical Ordering
 */
export const DSSSB_SUBJECT_ALIASES = [
  {
    key: 'GA',
    canonical: 'General Awareness',
    patterns: [/general awareness/i, /general studies/i, /samanya jankari/i, /gk/i, /current affairs/i]
  },
  {
    key: 'GI',
    canonical: 'General Intelligence and Reasoning Ability',
    patterns: [/reasoning/i, /general intelligence/i, /analytical ability/i, /tarkshakti/i, /logical/i]
  },
  {
    key: 'QA',
    canonical: 'Arithmetical and Numerical Ability',
    patterns: [/arithmetic/i, /numerical/i, /quantitative/i, /mathematics/i, /ankganit/i, /maths/i, /quant/i]
  },
  {
    key: 'HI',
    canonical: 'Hindi Language and Comprehension',
    patterns: [/hindi/i]
  },
  {
    key: 'EN',
    canonical: 'English Language and Comprehension',
    patterns: [/english/i]
  }
];

/**
 * Derives the high-level exam group from category string
 */
export function deriveExamGroup(category = '') {
  if (!category) return 'DSSSB';
  const c = category.toUpperCase();
  if (c.includes('SSC')) return 'SSC';
  if (c.includes('RRB') || c.includes('RAILWAY')) return 'RAILWAYS';
  if (c.includes('IBPS') || c.includes('SBI') || c.includes('BANK')) return 'BANKING';
  if (c.includes('UPSC') || c.includes('PSC') || c.includes('PCS')) return 'STATE_PSC';
  if (c.includes('DSSSB')) return 'DSSSB';
  if (
    /\b(TGT|PGT|PRT|ASO|DASS|WARDER|MATRON|PATWARI)\b/.test(c) ||
    c.includes('TRAINED GRADUATE TEACHER') ||
    c.includes('POST GRADUATE TEACHER') ||
    c.includes('ASSISTANT SECTION OFFICER') ||
    c.includes('PRIMARY TEACHER') ||
    c.includes('NURSERY TEACHER') ||
    c.includes('JUNIOR ASSISTANT') ||
    c.includes('HEAD CLERK') ||
    c.includes('SPECIAL EDUCATION') ||
    c.includes('STATISTICAL ASSISTANT') ||
    c.includes('WELFARE OFFICER') ||
    c.includes('NURSING OFFICER') ||
    c.includes('PHARMACIST')
  ) {
    return 'DSSSB';
  }
  return 'OTHER';
}

/**
 * Identifies the canonical subject from raw section titles
 */
export function identifySubject(rawSectionName) {
  if (!rawSectionName) return 'General Awareness';
  for (const sub of DSSSB_SUBJECT_ALIASES) {
    for (const pat of sub.patterns) {
      if (pat.test(rawSectionName)) {
        return sub.canonical;
      }
    }
  }
  return rawSectionName.trim();
}

/**
 * Cleans HTML markup, decodes HTML entities, and safely preserves diagram/figure images
 * converting relative DigiALM image paths to fully qualified CDN URLs.
 */
export function cleanHtmlText(raw) {
  if (!raw) return '';
  const imgPlaceholders = [];

  let text = String(raw)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    // Preserve diagram / formula / figure images with absolute DigiALM CDN paths
    .replace(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi, (match, src) => {
      // Exclude answer key status icons (tick, cross) and banner headers
      if (src.includes('tick.png') || src.includes('cross.png') || src.includes('DSSSB.jpg')) {
        return '';
      }
      const fullSrc = src.startsWith('http')
        ? src
        : `https://cdn.digialm.com${src.startsWith('/') ? '' : '/'}${src}`;
      const token = `__MOCK_IMG_TOKEN_${imgPlaceholders.length}__`;
      imgPlaceholders.push(
        `<img src="${fullSrc}" alt="Question Figure" class="mock-inline-img" style="max-height:180px;max-width:100%;vertical-align:middle;margin:8px 0;display:inline-block;border-radius:6px;border:1px solid rgba(255,255,255,0.15);" />`
      );
      return ` ${token} `;
    })
    // Line breaks and formatting
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<\/p>|<\/div>|<\/tr>/gi, '\n')
    // Common HTML Entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    // Strip other HTML tags
    .replace(/<[^>]+>/g, '')
    // Normalize spacing
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();

  // Re-inject preserved images
  imgPlaceholders.forEach((tag, idx) => {
    text = text.replace(`__MOCK_IMG_TOKEN_${idx}__`, tag);
  });

  return text;
}

/**
 * Classifies single-language question text so Hindi-only text is not mislabeled as English (and vice versa).
 */
function buildBilingualFields(text, options, passage = null) {
  const plain = String(text || '').replace(/<[^>]+>/g, '');
  const devCount = (plain.match(/[\u0900-\u097F]/g) || []).length;
  const latCount = (plain.match(/[A-Za-z]/g) || []).length;
  const payload = {
    text,
    ...(passage !== undefined ? { passage: passage || null } : {}),
    options
  };
  if (devCount > 0 && devCount >= latCount) {
    return { en: null, hi: payload };
  }
  if (latCount > 0 && devCount === 0) {
    return { en: payload, hi: null };
  }
  return { en: payload, hi: payload };
}

/**
 * Normalizes exam subject/name into professional titles across all exams
 * Does NOT force "DSSSB" if the category or target exam is SSC, RRB, Banking, etc.
 */
export function normalizeExamName(rawSubject, originalFilename = '', explicitCategory = '') {
  if (explicitCategory && explicitCategory.trim()) {
    return explicitCategory.trim();
  }

  let name = (rawSubject || '').trim();

  if (!name || name.length < 3) {
    name = (originalFilename || '')
      .replace(/\.(pdf|html|htm)$/i, '')
      .replace(/[-_]/g, ' ')
      .replace(/PYQ|Shift|\d{1,2}\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*\d{4}/gi, '')
      .trim();
  }

  if (!name) return 'Competitive Exam Practice';

  // Multi-exam checks:
  if (/ssc\s*cgl/i.test(name)) return 'SSC CGL (Combined Graduate Level)';
  if (/ssc\s*chsl/i.test(name)) return 'SSC CHSL (10+2 Level)';
  if (/ssc\s*mts/i.test(name)) return 'SSC MTS / Havaldar';
  if (/ssc/i.test(name)) return name.toUpperCase().startsWith('SSC') ? name : `SSC ${name}`;
  if (/rrb|railway|ntpc/i.test(name)) return name.toUpperCase().startsWith('RRB') ? name : `RRB ${name}`;
  if (/ibps|sbi|bank/i.test(name)) return name;

  if (/assistant section officer/i.test(name)) {
    return 'DSSSB Assistant Section Officer (ASO)';
  }
  if (/dass grade/i.test(name) || /junior assistant/i.test(name)) {
    return 'DSSSB DASS Grade II / IV (LDC / Jr. Assistant)';
  }
  if (/tgt/i.test(name)) {
    return name.toUpperCase().includes('DSSSB') ? name : `DSSSB ${name}`;
  }
  if (/pgt/i.test(name)) {
    return name.toUpperCase().includes('DSSSB') ? name : `DSSSB ${name}`;
  }
  if (/prt|nursery|primary/i.test(name)) {
    return 'DSSSB PRT / Nursery Teacher (Primary)';
  }
  if (/warder|matron/i.test(name)) {
    return 'DSSSB Warder / Matron (Prisons)';
  }
  if (/patwari|head clerk/i.test(name)) {
    return 'DSSSB Patwari / Head Clerk';
  }
  if (/mts|multi tasking/i.test(name) && /dsssb/i.test(name)) {
    return 'DSSSB Multi Tasking Staff (MTS)';
  }

  return name;
}

/**
 * Infers exam shift from shift timing string
 */
export function inferShift(shiftTiming) {
  if (!shiftTiming) return 'Shift 1';
  if (/([1-9]|1[0-2]):[0-5][0-9]\s*PM/i.test(shiftTiming)) {
    const m = shiftTiming.match(/([0-9]{1,2}):[0-9]{2}\s*(AM|PM)/i);
    if (m) {
      let h = parseInt(m[1], 10);
      if (m[2].toUpperCase() === 'PM' && h < 12) h += 12;
      if (h >= 15) return 'Shift 3';
      if (h >= 11) return 'Shift 2';
    }
  }
  return 'Shift 1';
}

/**
 * Parses TCS iON / DigiALM HTML Answer Key
 */
export function parseDigiAlmHtml(content) {
  const dateMatch =
    content.match(/Test Date<\/td>\s*<td[^>]*>([^<]+)<\/td>/i) ||
    content.match(/Test Date\s*[:\-]?\s*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i);
  const timeMatch =
    content.match(/Test Time<\/td>\s*<td[^>]*>([^<]+)<\/td>/i) ||
    content.match(/Test Time\s*[:\-]?\s*([0-9]{1,2}:[0-9]{2}\s*(?:AM|PM)\s*-\s*[0-9]{1,2}:[0-9]{2}\s*(?:AM|PM))/i);
  const subjectMatch =
    content.match(/Subject<\/td>\s*<td[^>]*>([^<]+)<\/td>/i) ||
    content.match(/Subject\s*[:\-]?\s*([^\r\n<]+)/i);

  const examDate = dateMatch ? dateMatch[1].trim() : new Date().toLocaleDateString('en-GB');
  const shiftTiming = timeMatch ? timeMatch[1].trim() : '09:00 AM - 11:00 AM';
  const examName = normalizeExamName(subjectMatch ? subjectMatch[1].trim() : '');
  const shift = inferShift(shiftTiming);

  const sectionContainers = content.split(/<div[^>]*class=["'][^"']*section-cntnr[^"']*["'][^>]*>/i);

  const parsedQuestions = [];
  const sectionsList = [];
  let globalQNum = 1;

  for (let s = 1; s < sectionContainers.length; s++) {
    const secHtml = sectionContainers[s];
    const secLblMatch = secHtml.match(/<div[^>]*class=["'][^"']*section-lbl[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    let rawSecTitle = 'Section ' + s;
    if (secLblMatch) {
      rawSecTitle = secLblMatch[1]
        .replace(/<[^>]+>/g, '')
        .replace(/Section\s*:\s*/i, '')
        .replace(/&nbsp;/g, ' ')
        .trim();
    }

    const isPart2 = /\b2\b/.test(rawSecTitle);
    const baseSubject = identifySubject(rawSecTitle.replace(/\s*2\s*$/, '').trim());
    const formattedSection = `${baseSubject} (${isPart2 ? 'Section 2' : 'Section 1'})`;
    sectionsList.push(formattedSection);

    const qPanels = secHtml.split(/<div[^>]*class=["'][^"']*question-pnl[^"']*["'][^>]*>/i);

    for (let q = 1; q < qPanels.length; q++) {
      const qBlock = qPanels[q];

      const qIdMatch =
        qBlock.match(/Question ID\s*[:\-]?\s*<\/td>\s*<td[^>]*class=["']bold["'][^>]*>([0-9]+)<\/td>/i) ||
        qBlock.match(/Question ID\s*[:\-]?\s*([0-9]+)/i);
      const questionId = qIdMatch ? qIdMatch[1].trim() : `qid_${globalQNum}`;

      const chosenMatch =
        qBlock.match(/Chosen Option\s*[:\-]?\s*<\/td>\s*<td[^>]*class=["']bold["'][^>]*>([1-4])<\/td>/i) ||
        qBlock.match(/Chosen Option\s*[:\-]?\s*([1-4])/i);
      const chosenOption = chosenMatch ? parseInt(chosenMatch[1], 10) - 1 : null;

      let passage = '';
      const compMatch = qBlock.match(/<td[^>]*colspan=["']2["'][^>]*style=["'][^"']*text-align:\s*left[^"']*["'][^>]*>([\s\S]*?)<\/td>/i);
      if (compMatch && (qBlock.includes('Comprehension:') || qBlock.includes('गद्यांश') || qBlock.includes('Direction') || qBlock.includes('निर्देश'))) {
        passage = cleanHtmlText(compMatch[1].replace(/<\/tr>[\s\S]*$/, ''));
      }

      const qNumMatch = qBlock.match(/<td[^>]*class=["']bold["'][^>]*>\s*Q\.([0-9]+)\s*<\/td>\s*<td[^>]*class=["']bold["'][^>]*>([\s\S]*?)<\/td>/i);
      let rawQText = '';
      let localQNum = q;
      if (qNumMatch) {
        localQNum = parseInt(qNumMatch[1], 10);
        rawQText = qNumMatch[2];
      }

      const optRegex = /<td[^>]*class=["'](rightAns|wrngAns)[^"']*["'][^>]*>([\s\S]*?)<\/td>/gi;
      const options = [];
      let correctOptIdx = -1;
      let optIndex = 0;
      let om;

      while ((om = optRegex.exec(qBlock)) !== null) {
        const isRight = om[1] === 'rightAns' || om[2].includes('tick.png');
        if (isRight) {
          correctOptIdx = optIndex;
        }

        let optText = om[2]
          .replace(/<img[^>]+src=["'][^"']*(?:tick|cross)\.png["'][^>]*>/gi, '')
          .replace(/^[1-4]\.\s*/, '');

        optText = cleanHtmlText(optText);
        options.push(optText || `Option ${optIndex + 1}`);
        optIndex++;
      }

      while (options.length < 4) {
        options.push(`Option ${options.length + 1}`);
      }

      const hasAnswerKey = correctOptIdx >= 0;
      if (correctOptIdx < 0) {
        correctOptIdx = chosenOption !== null ? chosenOption : 0;
      }

      const cleanStatement = cleanHtmlText(rawQText) || `Question ${globalQNum}`;

      let fullQuestionText = cleanStatement;
      if (passage) {
        fullQuestionText = `Comprehension / Passage:\n${passage}\n\nQuestion:\n${cleanStatement}`;
      }

      parsedQuestions.push({
        id: `q_${crypto.randomUUID()}`,
        questionNumber: globalQNum,
        localQuestionNumber: localQNum,
        section: formattedSection,
        sectionNumber: isPart2 ? 2 : 1,
        subject: baseSubject,
        passage: passage || null,
        statementOnly: cleanStatement,
        text: fullQuestionText,
        options: options.slice(0, 4),
        correctOptionIndex: correctOptIdx,
        correctOptionText: options[correctOptIdx],
        hasAnswerKey,
        questionId,
        chosenOption,
        marks: 1,
        negativeMarks: 0.25
      });

      globalQNum++;
    }
  }

  const subjectGroups = Array.from(new Set(parsedQuestions.map(q => q.subject)));

  return {
    examName,
    examDate,
    shift,
    shiftTiming,
    sections: sectionsList,
    subjectGroups,
    totalQuestions: parsedQuestions.length,
    questions: parsedQuestions,
    fileHash: computeContentHash(content)
  };
}

/**
 * Fetch and Parse DigiALM Answer Key from Live URL
 */
export async function parseDigiAlmUrl(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch DigiALM URL (HTTP ${res.status}): ${url}`);
  }

  const html = await res.text();
  const parsed = parseDigiAlmHtml(html);
  parsed.sourceUrl = url;
  return parsed;
}

/**
 * Universal Paper Parser from Live URL (Supports both DigiALM HTML & PDF files)
 */
export async function parsePaperFromUrl(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch exam paper URL (HTTP ${res.status}): ${url}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf') || url.toLowerCase().endsWith('.pdf')) {
    const arrayBuffer = await res.arrayBuffer();
    const parsed = await parseMockPdf(Buffer.from(arrayBuffer), url);
    parsed.sourceUrl = url;
    return parsed;
  }

  const text = await res.text();
  if (text.startsWith('%PDF')) {
    const parsed = await parseMockPdf(Buffer.from(text, 'binary'), url);
    parsed.sourceUrl = url;
    return parsed;
  }

  const parsed = parseDigiAlmHtml(text);
  parsed.sourceUrl = url;
  return parsed;
}

/**
 * Parses generic numbered questions from extracted PDF text
 * Supports both single-line and multiline options, bilingual text, and Correct Ans tags
 */
export function extractGenericQuestionsFromText(fullText, options = {}) {
  const defaultSubject = options.subject || 'General Awareness';
  const questions = [];

  // Match question headers like: 1. or Q.1 or Q1. or Question 1:
  const qRegex = /(?:^|\n)\s*(?:Q(?:uestion)?\.?\s*(\d+)|\b(\d+)\.)\s+([\s\S]*?)(?=(?:^|\n)\s*(?:Q(?:uestion)?\.?\s*\d+|\b\d+\.)\s+|$)/gi;
  let match;
  let qNum = 1;

  while ((match = qRegex.exec(fullText)) !== null) {
    const rawNum = parseInt(match[1] || match[2], 10);
    const body = match[3].trim();
    if (!body || body.length < 5) continue;

    // Check for Answer line: Correct Ans: B or Ans: (B) or Correct: 2 or उत्तर: C
    let correctOptIdx = 0;
    const ansMatch = body.match(/(?:Correct\s*Ans(?:wer)?|Ans(?:wer)?|Correct(?:\s*Option)?|उत्तर)\s*[:\-]?\s*\(?([A-Da-d1-4])\)?/i);
    if (ansMatch) {
      const a = ansMatch[1].toUpperCase();
      if (a === 'A' || a === '1') correctOptIdx = 0;
      else if (a === 'B' || a === '2') correctOptIdx = 1;
      else if (a === 'C' || a === '3') correctOptIdx = 2;
      else if (a === 'D' || a === '4') correctOptIdx = 3;
    }

    const cleanBody = body.replace(/(?:Correct\s*Ans(?:wer)?|Ans(?:wer)?|Correct(?:\s*Option)?|उत्तर)\s*[:\-]?\s*\(?[A-Da-d1-4]\)?/gi, '').trim();

    // Detect options: (A), (B), (C), (D) horizontally or vertically
    const optRegex = /\(([A-D1-4])\)\s*([\s\S]*?)(?=\([A-D1-4]\)|$)/gi;
    const optionsFound = [];
    let optM;
    let firstOptIndex = -1;

    while ((optM = optRegex.exec(cleanBody)) !== null) {
      if (firstOptIndex < 0) firstOptIndex = optM.index;
      optionsFound.push(optM[2].trim());
    }

    // Fallback if options use A. B. C. D. or 1. 2. 3. 4.
    if (optionsFound.length < 4) {
      const altOptRegex = /(?:^|\s{2,}|\n)(?:[A-D1-4]\.|\([A-D1-4]\))\s*([^\n\r]+)/g;
      const altOpts = [];
      let am;
      while ((am = altOptRegex.exec(cleanBody)) !== null) {
        altOpts.push(am[1].trim());
      }
      if (altOpts.length >= 4) {
        optionsFound.length = 0;
        optionsFound.push(...altOpts.slice(0, 4));
      }
    }

    while (optionsFound.length < 4) {
      optionsFound.push(`Option ${optionsFound.length + 1}`);
    }

    let statement = (firstOptIndex > 0 ? cleanBody.slice(0, firstOptIndex) : cleanBody)
      .replace(/--\s*\d+\s*of\s*\d+\s*--/gi, '')
      .replace(/Page\s*[-:]?\s*\d+/gi, '')
      .replace(/testbook|Enroll in Testbook|Google Play/gi, '')
      .trim();

    if (!statement || statement.length < 3) continue;

    questions.push({
      id: `q_${crypto.randomUUID()}`,
      questionNumber: qNum,
      localQuestionNumber: qNum,
      subject: defaultSubject,
      section: defaultSubject,
      text: statement,
      options: optionsFound.slice(0, 4),
      correctOptionIndex: correctOptIdx,
      correctOptionText: optionsFound[correctOptIdx] || optionsFound[0],
      marks: Number(options.correctMarks) || 1,
      negativeMarks: options.negativeMarks !== undefined ? Number(options.negativeMarks) : 0.25,
      ...buildBilingualFields(statement, optionsFound.slice(0, 4))
    });

    qNum++;
  }

  return questions;
}

/**
 * Intelligent Multi-Shift Compilation Parser
 * Scans multi-paper compilation PDFs (e.g. SSC CGL All Shift Compilation, RRB All Shift, etc.)
 * Separates shifts by header tags like "SSC CGL 2026 (HELD ON: 30 SEP 2026 SHIFT 2)"
 */
export function parseMultiShiftCompilationText(fullText, options = {}) {
  const shiftRegex = /(?:^|\n)\s*([^\r\n()]+?)\s*(?:(\d{4}))?\s*\(\s*(?:HELD\s*ON|DATE)?\s*[:\-]?\s*([0-9]{1,2}\s+[A-Za-z]{3,9}\s+[0-9]{4}|[0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})\s*(?:(?:,|–|-)?\s*(SHIFT\s*[0-9A-Za-z]+|MORNING|EVENING|AFTERNOON))?\s*\)/gi;

  const headerMatches = [];
  let m;
  while ((m = shiftRegex.exec(fullText)) !== null) {
    headerMatches.push({
      index: m.index,
      rawHeader: m[0],
      rawExam: m[1].replace(/testbook|Enroll|page\s*\d+/gi, '').trim(),
      year: m[2] ? parseInt(m[2], 10) : null,
      date: m[3].trim(),
      shift: m[4] ? m[4].replace(/shift\s*/i, 'Shift ').trim() : 'Shift 1'
    });
  }

  if (headerMatches.length === 0) {
    return null;
  }

  // Deduplicate consecutive identical headers (often repeated at the top of every page of that shift)
  const uniqueShifts = [];
  for (let i = 0; i < headerMatches.length; i++) {
    const cur = headerMatches[i];
    const prev = uniqueShifts[uniqueShifts.length - 1];
    if (!prev || prev.date !== cur.date || prev.shift.toLowerCase() !== cur.shift.toLowerCase()) {
      uniqueShifts.push(cur);
    }
  }

  const parsedShifts = [];
  for (let i = 0; i < uniqueShifts.length; i++) {
    const cur = uniqueShifts[i];
    const startIndex = cur.index;
    const nextShift = uniqueShifts[i + 1];
    const endIndex = nextShift ? nextShift.index : fullText.length;
    const shiftChunkText = fullText.slice(startIndex, endIndex);

    const shiftData = parseQuestionsFromShiftText(shiftChunkText, cur, options);
    if (shiftData && shiftData.questions.length > 0) {
      parsedShifts.push(shiftData);
    }
  }

  return parsedShifts.length > 0 ? parsedShifts : null;
}

/**
 * Parses individual questions and sections within a shift block
 */
export function parseQuestionsFromShiftText(shiftText, headerMeta, options = {}) {
  const rawExam = headerMeta.rawExam || options.category || 'SSC CGL';
  const examGroup = deriveExamGroup(rawExam);
  const normalizedCategory = normalizeExamName(rawExam, '', options.category);
  const examYear = headerMeta.year || (headerMeta.date.match(/\d{4}/) ? parseInt(headerMeta.date.match(/\d{4}/)[0], 10) : new Date().getFullYear());
  const examDate = headerMeta.date;
  const shift = headerMeta.shift;

  // Split questions: Question numbering (1., 2., 101., etc.)
  const qBlocks = shiftText.split(/(?:^|\n)\s*(?=(?:Q(?:uestion)?\.?\s*\d+|\b\d+\.)\s+)/i);

  const questions = [];
  let curSubject = 'General Intelligence and Reasoning Ability';
  let curSectionName = 'General Intelligence & Reasoning';
  const sectionsFound = new Set();

  for (const block of qBlocks) {
    if (!block || block.length < 10) continue;

    // Check if section header precedes the question
    for (const subAlias of DSSSB_SUBJECT_ALIASES) {
      for (const pat of subAlias.patterns) {
        if (pat.test(block.slice(0, 120))) {
          curSubject = subAlias.canonical;
          curSectionName = subAlias.canonical;
          break;
        }
      }
    }
    sectionsFound.add(curSectionName);

    const qMatch = block.match(/(?:^|\n)\s*(?:Q(?:uestion)?\.?\s*(\d+)|\b(\d+)\.)\s+([\s\S]+)/i);
    if (!qMatch) continue;

    const content = qMatch[3].trim();

    // Correct Ans detection
    const ansMatch = content.match(/(?:Correct\s*Ans(?:wer)?|Ans(?:wer)?|Correct(?:\s*Option)?|उत्तर)\s*[:\-]?\s*\(?([A-Da-d1-4])\)?/i);
    let correctOptIdx = 0;
    if (ansMatch) {
      const a = ansMatch[1].toUpperCase();
      if (a === 'A' || a === '1') correctOptIdx = 0;
      else if (a === 'B' || a === '2') correctOptIdx = 1;
      else if (a === 'C' || a === '3') correctOptIdx = 2;
      else if (a === 'D' || a === '4') correctOptIdx = 3;
    }

    const cleanBody = content.replace(/(?:Correct\s*Ans(?:wer)?|Ans(?:wer)?|Correct(?:\s*Option)?|उत्तर)\s*[:\-]?\s*\(?[A-Da-d1-4]\)?/gi, '').trim();

    const optRegex = /\(([A-D1-4])\)\s*([\s\S]*?)(?=\([A-D1-4]\)|$)/gi;
    const options = [];
    let optM;
    let firstOptIndex = -1;

    while ((optM = optRegex.exec(cleanBody)) !== null) {
      if (firstOptIndex < 0) firstOptIndex = optM.index;
      options.push(optM[2].trim());
    }

    if (options.length < 4) {
      const altOptRegex = /(?:^|\s{2,}|\n)(?:[A-D1-4]\.|\([A-D1-4]\))\s*([^\n\r]+)/g;
      const altOpts = [];
      let am;
      while ((am = altOptRegex.exec(cleanBody)) !== null) {
        altOpts.push(am[1].trim());
      }
      if (altOpts.length >= 4) {
        options.length = 0;
        options.push(...altOpts.slice(0, 4));
      }
    }

    while (options.length < 4) {
      options.push(`Option ${options.length + 1}`);
    }

    const questionText = (firstOptIndex > 0 ? cleanBody.slice(0, firstOptIndex) : cleanBody)
      .replace(/--\s*\d+\s*of\s*\d+\s*--/gi, '')
      .replace(/Page\s*[-:]?\s*\d+/gi, '')
      .replace(/testbook|Enroll in Testbook|Google Play/gi, '')
      .trim();

    if (!questionText || questionText.length < 3) continue;

    const globalNum = questions.length + 1;
    const localNum = (questions.length % 25) + 1;

    questions.push({
      id: `q_${crypto.randomUUID()}`,
      questionNumber: globalNum,
      localQuestionNumber: localNum,
      subject: curSubject,
      section: curSectionName,
      text: questionText,
      options: options.slice(0, 4),
      correctOptionIndex: correctOptIdx,
      correctOptionText: options[correctOptIdx] || options[0],
      marks: examGroup === 'SSC' ? 2 : 1,
      negativeMarks: examGroup === 'SSC' ? 0.50 : 0.25,
      ...buildBilingualFields(questionText, options.slice(0, 4))
    });
  }

  // Ensure canonical 4-section assignment if SSC 100 questions
  if (questions.length >= 100 && examGroup === 'SSC') {
    const sscOrder = [
      'General Intelligence and Reasoning Ability',
      'General Awareness',
      'Arithmetical and Numerical Ability',
      'English Language and Comprehension'
    ];
    questions.forEach((q, idx) => {
      const secIdx = Math.min(3, Math.floor(idx / 25));
      q.subject = sscOrder[secIdx];
      q.section = sscOrder[secIdx];
      q.localQuestionNumber = (idx % 25) + 1;
      q.questionNumber = idx + 1;
    });
  }

  return {
    examName: normalizedCategory,
    category: normalizedCategory,
    exam: examGroup,
    examDate,
    examYear,
    shift,
    shiftTiming: examGroup === 'SSC' ? '60 Mins (15 Min / Section)' : (examGroup === 'BANKING' ? '60 Mins (20 Min / Section)' : '120 Mins Combined'),
    totalQuestions: questions.length,
    sections: Array.from(sectionsFound),
    questions
  };
}

/**
 * Parses a TCS iON / Competitive Exam PDF buffer with memory safety & page cleanup
 */
export async function parseMockPdf(pdfBuffer, originalFilename = '', options = {}) {
  // If buffer is HTML or text, handle as HTML
  const rawPrefix = pdfBuffer.slice(0, 100).toString('utf8');
  if (rawPrefix.includes('<html') || rawPrefix.includes('<!DOCTYPE') || originalFilename.endsWith('.html') || originalFilename.endsWith('.htm')) {
    return parseDigiAlmHtml(pdfBuffer.toString('utf8'));
  }

  const p = new PDFParse(new Uint8Array(pdfBuffer));
  let fullText = '';
  let doc = null;

  try {
    const textResult = await p.getText();
    fullText = textResult?.text || '';
    doc = await p.load();
  } catch (err) {
    console.warn('[pdfParser] PDFParse load warning:', redactSensitiveText(err.message));
  }

  // Check if PDF is a compilation or contains multi-shift headers (e.g. All Shift Compilation PDF)
  const multiShifts = parseMultiShiftCompilationText(fullText, options);
  if (multiShifts && multiShifts.length > 0) {
    try {
      await p.destroy();
    } catch {}
    return {
      isMultiShift: true,
      shifts: multiShifts,
      totalShifts: multiShifts.length,
      totalQuestions: multiShifts.reduce((acc, s) => acc + s.questions.length, 0),
      examName: multiShifts[0].examName,
      category: options.category || multiShifts[0].category,
      exam: multiShifts[0].exam,
      fileHash: computeContentHash(pdfBuffer)
    };
  }

  // 1. Extract Exam Metadata
  const examDateMatch = fullText.match(/Test Date\s*[:\-]?\s*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i);
  const examTimeMatch = fullText.match(/Test Time\s*[:\-]?\s*([0-9]{1,2}:[0-9]{2}\s*(?:AM|PM)\s*-\s*[0-9]{1,2}:[0-9]{2}\s*(?:AM|PM))/i);
  const subjectMatch = fullText.match(/Subject\s*[:\-]?\s*([^\r\n]+)/i);

  const examDate = options.examDate || (examDateMatch ? examDateMatch[1].trim() : new Date().toLocaleDateString('en-GB'));
  const shiftTiming = options.shiftTiming || (examTimeMatch ? examTimeMatch[1].trim() : '09:00 AM - 11:00 AM');
  const shift = options.shift || inferShift(shiftTiming);
  const examName = options.category || normalizeExamName(subjectMatch ? subjectMatch[1].trim() : '', originalFilename, options.category);

  // 2. Extract Questions
  const allParsedQuestions = [];
  const isTcsIon = /Question ID\s*[:\-]?\s*[0-9]+/i.test(fullText) || (/Q\.\s*[0-9]+/i.test(fullText) && /Chosen Option/i.test(fullText));

  // If TCS iON document has a moderate page count (<= 35 pages), we can extract exact tick coordinates safely
  if (doc && doc.numPages && doc.numPages <= 35 && isTcsIon) {
    let curSectionSubject = options.subject || 'General Awareness';
    let sectionIndex = 1;
    let localQNum = 0;
    let globalQNum = 1;

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      let page = null;
      try {
        page = await doc.getPage(pageNum);
        const textContent = await page.getTextContent();
        let ops = { fnArray: [], argsArray: [] };
        try {
          ops = (await page.getOperatorList()) || { fnArray: [], argsArray: [] };
        } catch {
          // ignore font/operator warnings on custom pages
        }

        let curTransform = [1, 0, 0, 1, 0, 0];
        const ticks = [];
        const fnArray = ops.fnArray || [];
        const argsArray = ops.argsArray || [];

        for (let i = 0; i < fnArray.length; i++) {
          const fn = fnArray[i];
          const args = argsArray[i];
          if (fn === 12 || fn === 11) curTransform = args;
          if (fn === 85 && args) {
            const [img, w, h] = args;
            if ((w === 16 && h === 16) || (typeof img === 'string' && img.endsWith('_3'))) {
              ticks.push({ y: Math.round(curTransform[5]), x: Math.round(curTransform[4]) });
            }
          }
        }

        const items = textContent.items
          .map(it => ({
            str: it.str.trim(),
            y: Math.round(it.transform[5]),
            x: Math.round(it.transform[4])
          }))
          .filter(it => it.str);

        for (const it of items) {
          const m = it.str.match(/Section\s*:\s*(.+)/i);
          if (m && m[1].trim()) {
            curSectionSubject = options.subject || identifySubject(m[1].trim());
          }
        }

        const qMarkers = [];
        for (let i = 0; i < items.length; i++) {
          const match = items[i].str.match(/^Q\.([0-9]+)/i);
          if (match) {
            qMarkers.push({
              qNum: parseInt(match[1], 10),
              y: items[i].y,
              index: i
            });
          }
        }

        for (let k = 0; k < qMarkers.length; k++) {
          const marker = qMarkers[k];
          const nextY = k < qMarkers.length - 1 ? qMarkers[k + 1].y : -9999;

          if (marker.qNum === 1 && localQNum >= 15 && !options.subject) {
            sectionIndex++;
            localQNum = 0;
            if (curSectionSubject === 'General Awareness' && sectionIndex === 2) {
              curSectionSubject = 'General Intelligence and Reasoning Ability';
            } else if (sectionIndex === 3) {
              curSectionSubject = 'Arithmetical and Numerical Ability';
            } else if (sectionIndex === 4) {
              curSectionSubject = 'English Language and Comprehension';
            } else if (sectionIndex === 5) {
              curSectionSubject = 'Hindi Language and Comprehension';
            }
          }

          localQNum++;

          const qItems = items.filter(it => it.y <= marker.y && it.y > nextY);
          let qTextParts = [];
          let inOptions = false;
          let optItems = [];
          let qId = `qid_${globalQNum}`;
          let chosenOpt = null;

          for (const it of qItems) {
            if (/^Q\.[0-9]+/i.test(it.str)) continue;
            const optMatch = it.str.match(/^(?:Ans\s*)?([1-4])\./i);
            if (optMatch) {
              inOptions = true;
              optItems.push({
                optNum: parseInt(optMatch[1], 10),
                y: it.y,
                text: it.str.replace(/^(?:Ans\s*)?[1-4]\.\s*/, '')
              });
              continue;
            }
            if (/Question ID\s*[:\-]?\s*([0-9]+)/i.test(it.str)) {
              const m = it.str.match(/Question ID\s*[:\-]?\s*([0-9]+)/i);
              if (m) qId = m[1];
              continue;
            }
            if (/Chosen Option\s*[:\-]?\s*([1-4])/i.test(it.str)) {
              const m = it.str.match(/Chosen Option\s*[:\-]?\s*([1-4])/i);
              if (m) chosenOpt = parseInt(m[1], 10) - 1;
              continue;
            }
            if (/Status\s*:/i.test(it.str) || /Page-\s*[0-9]+/i.test(it.str)) continue;

            if (!inOptions) {
              qTextParts.push(it.str);
            } else if (optItems.length > 0) {
              optItems[optItems.length - 1].text += ' ' + it.str;
            }
          }

          const cleanQText = qTextParts.join(' ').replace(/\s*Ans\s*$/i, '').trim();

          const finalOptions = [];
          for (let o = 1; o <= 4; o++) {
            const found = optItems.find(item => item.optNum === o);
            if (found) {
              const cleanedText = found.text
                .replace(/\s*(?:Question ID|Status|Chosen Option).*$/i, '')
                .trim();
              finalOptions.push(cleanedText || `Option ${o}`);
            } else {
              finalOptions.push(`Option ${o}`);
            }
          }

          const qTicks = ticks.filter(t => t.y <= marker.y + 10 && t.y >= nextY);
          let correctOptIdx = -1;
          if (qTicks.length > 0 && optItems.length > 0) {
            const tick = qTicks[0];
            let closest = null;
            let minDiff = 999;
            for (const opt of optItems) {
              const diff = Math.abs(opt.y - tick.y);
              if (diff < minDiff) {
                minDiff = diff;
                closest = opt;
              }
            }
            if (closest && minDiff <= 15) {
              correctOptIdx = closest.optNum - 1;
            }
          }

          if (correctOptIdx < 0 && chosenOpt !== null) {
            correctOptIdx = chosenOpt;
          }
          if (correctOptIdx < 0 || correctOptIdx > 3) {
            correctOptIdx = 0;
          }

          allParsedQuestions.push({
            id: `q_${crypto.randomUUID()}`,
            questionNumber: globalQNum,
            subject: options.subject || curSectionSubject,
            rawSection: `Section ${sectionIndex}`,
            text: cleanQText || `Question ${globalQNum}`,
            options: finalOptions,
            correctOptionIndex: correctOptIdx,
            correctOptionText: finalOptions[correctOptIdx],
            questionId: qId,
            marks: Number(options.correctMarks) || 1,
            negativeMarks: options.negativeMarks !== undefined ? Number(options.negativeMarks) : 0.25
          });

          globalQNum++;
        }
      } catch (pageErr) {
        console.warn(`[pdfParser] Warning on page ${pageNum}:`, redactSensitiveText(pageErr.message));
      } finally {
        // CRITICAL FOR MEMORY MANAGEMENT: Clear page caches immediately
        if (page && typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }
    }
  }

  // Always destroy parser instance to free worker & V8 heap
  try {
    await p.destroy();
  } catch {}

  // Fallback: If page-by-page operator search found 0 questions (e.g. non-TCS iON PDF, single subject drill, or > 35 pages)
  let questionsToUse = allParsedQuestions;
  if (questionsToUse.length === 0 && fullText) {
    questionsToUse = extractGenericQuestionsFromText(fullText, options);
  }

  // 3. Subsections mapping
  const subjectGroups = {};
  for (const q of questionsToUse) {
    const sName = options.subject || q.subject || 'General Awareness';
    q.subject = sName;
    if (!subjectGroups[sName]) subjectGroups[sName] = [];
    subjectGroups[sName].push(q);
  }

  const finalSectionsList = [];
  const finalQuestions = [];
  let finalQNum = 1;

  for (const [subjectName, qList] of Object.entries(subjectGroups)) {
    if (qList.length > 20 && !options.subject) {
      const sec1Name = `${subjectName} (Section 1)`;
      const sec2Name = `${subjectName} (Section 2)`;
      finalSectionsList.push(sec1Name, sec2Name);

      const sec1Qs = qList.slice(0, 20);
      const sec2Qs = qList.slice(20, 40);

      sec1Qs.forEach((q, idx) => {
        q.section = sec1Name;
        q.sectionNumber = 1;
        q.localQuestionNumber = idx + 1;
        q.questionNumber = finalQNum++;
        finalQuestions.push(q);
      });

      sec2Qs.forEach((q, idx) => {
        q.section = sec2Name;
        q.sectionNumber = 2;
        q.localQuestionNumber = idx + 1;
        q.questionNumber = finalQNum++;
        finalQuestions.push(q);
      });
    } else {
      const secName = `${subjectName}`;
      finalSectionsList.push(secName);
      qList.forEach((q, idx) => {
        q.section = secName;
        q.sectionNumber = 1;
        q.localQuestionNumber = idx + 1;
        q.questionNumber = finalQNum++;
        finalQuestions.push(q);
      });
    }
  }

  return {
    examName,
    examDate,
    shift,
    shiftTiming,
    totalQuestions: finalQuestions.length,
    sections: finalSectionsList,
    subjectGroups: Object.keys(subjectGroups),
    questions: finalQuestions,
    fileHash: computeContentHash(pdfBuffer)
  };
}

/**
 * Builds Full Mock + Sectional Mocks ready for MongoDB insertion
 * Supports both:
 * 1. Full Multi-Section CBT Paper (120 min combined)
 * 2. Single Subject Sectional Drill Mode (auto-splits N questions into K non-overlapping tests of specified size & timer)
 * STRICTLY assigns mocks ONLY to the selected category!
 */
export function buildMockModels(parsedData, customOverrides = {}) {
  const paperType = customOverrides.paperType || 'FULL';
  const examDate = customOverrides.examDate || parsedData.examDate;
  const shift = customOverrides.shift || parsedData.shift;
  const shiftTiming = customOverrides.shiftTiming || parsedData.shiftTiming;

  // Strict Category Isolation: If customOverrides.category is provided, use it without alteration!
  let category = customOverrides.category;
  if (!category || !category.trim()) {
    const rawName = parsedData.examName || '';
    if (/assistant section officer/i.test(rawName)) {
      category = 'Assistant Section Officer (ASO)';
    } else if (/dass grade/i.test(rawName) || /junior assistant/i.test(rawName)) {
      category = 'DASS Grade II / IV (LDC / Jr. Assistant)';
    } else if (/tgt/i.test(rawName)) {
      category = rawName.includes('TGT') ? rawName : `TGT ${rawName}`;
    } else if (/pgt/i.test(rawName)) {
      category = rawName.includes('PGT') ? rawName : `PGT ${rawName}`;
    } else if (/prt|primary/i.test(rawName)) {
      category = 'PRT / Primary Teacher';
    } else if (/warder|matron/i.test(rawName)) {
      category = 'Warder / Matron (Prisons)';
    } else if (/patwari/i.test(rawName)) {
      category = 'Patwari / Head Clerk';
    } else if (/mts|multi tasking/i.test(rawName)) {
      category = 'Multi Tasking Staff (MTS)';
    } else {
      category = rawName || 'General Mock Series';
    }
  }

  const exam = customOverrides.exam || deriveExamGroup(category);
  const examName = customOverrides.examName || `${category}`;

  const yearMatch = examDate.match(/[0-9]{4}/);
  const examYear = yearMatch ? parseInt(yearMatch[0], 10) : new Date().getFullYear();

  const slug = (str) =>
    (str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const dateSlug = examDate.replace(/[\/\-]/g, '');
  const fileHash = customOverrides.fileHash || parsedData.fileHash || null;
  const sourceUrl = customOverrides.sourceUrl || parsedData.sourceUrl || null;
  const slotKey = createSlotKey(category, examDate, shift);

  const correctMarks = Number(customOverrides.correctMarks) || 1;
  const negativeMarks = customOverrides.negativeMarks !== undefined ? Number(customOverrides.negativeMarks) : -0.25;
  const markingScheme = { correct: correctMarks, incorrect: negativeMarks };

  // =========================================================================
  // SCENARIO 1: SINGLE SUBJECT SECTIONAL DRILL MODE
  // Admin uploaded single subject questions (e.g. 50 Maths Qs) and wants sectional mocks
  // =========================================================================
  if (paperType === 'SECTIONAL') {
    const targetSubject = customOverrides.subject || parsedData.subjectGroups?.[0] || 'Mathematics';
    const questionsPerTest = parseInt(customOverrides.questionsPerTest, 10) || 20;
    const durationMinutes = parseInt(customOverrides.durationMinutes, 10) || 20;

    const allQuestions = parsedData.questions || [];
    const sectionalMocks = [];

    // Slice questions into chunks of questionsPerTest
    const totalBatches = Math.max(1, Math.ceil(allQuestions.length / questionsPerTest));

    for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
      const slice = allQuestions.slice(batchIdx * questionsPerTest, (batchIdx + 1) * questionsPerTest);
      if (slice.length === 0) continue;

      const testNum = batchIdx + 1;
      const secMockId = `mock_${crypto.randomUUID()}`;

      const secQuestions = slice.map((q, idx) => ({
        ...q,
        localQuestionNumber: idx + 1,
        questionNumber: idx + 1,
        subject: targetSubject,
        section: targetSubject,
        marks: correctMarks,
        negativeMarks: Math.abs(negativeMarks),
        ...(q.en || q.hi ? { en: q.en || null, hi: q.hi || null } : buildBilingualFields(q.text, q.options, q.passage || null))
      }));

      const secMock = {
        id: secMockId,
        title: `${category} - ${targetSubject} Sectional Test #${testNum} (${secQuestions.length} Qs)`,
        category, // STRICT ISOLATION: Belong strictly to the chosen category
        exam,
        examYear,
        examDate,
        shift,
        shiftTiming: `${durationMinutes} Min Practice Drill`,
        slotKey: `${slotKey}__${slug(targetSubject)}__test${testNum}`,
        fileHash,
        sourceUrl,
        questionSignatures: extractQuestionSignatures(secQuestions),
        mockType: 'SECTIONAL',
        durationMinutes,
        totalQuestions: secQuestions.length,
        totalMarks: secQuestions.length * correctMarks,
        markingScheme,
        sections: [targetSubject],
        rules: {
          noSectionSwitch: true,
          sectionalTimer: false,
          timerMinutes: durationMinutes
        },
        isSolved: true,
        status: 'PENDING_REVIEW',
        isPublished: false,
        isLive: false,
        questions: secQuestions
      };

      sectionalMocks.push(secMock);
    }

    return {
      fullMock: null,
      sectionalMocks
    };
  }

  // =========================================================================
  // SCENARIO 2: FULL MULTI-SECTION EXAM PAPER
  // Generates 1 Combined Full Mock + Sectional Mocks for its subsections
  // =========================================================================
  const baseId = `mock-${slug(category)}-${dateSlug}-${slug(shift)}`;
  const questionSignatures = extractQuestionSignatures(parsedData.questions);
  const fullDuration = parseInt(customOverrides.durationMinutes, 10) || 120;

  const fullMock = {
    id: `mock_${crypto.randomUUID()}`,
    title: `${examName} CBT Full Mock Paper - ${shift} (${examDate})`,
    category, // STRICT ISOLATION
    exam,
    examYear,
    examDate,
    shift,
    shiftTiming,
    slotKey,
    fileHash,
    sourceUrl,
    questionSignatures,
    mockType: 'FULL',
    durationMinutes: fullDuration,
    totalQuestions: parsedData.questions.length,
    totalMarks: parsedData.questions.length * correctMarks,
    markingScheme,
    sections: parsedData.sections,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      timerMinutes: fullDuration
    },
    isSolved: true,
    status: 'PENDING_REVIEW',
    isPublished: false,
    isLive: false,
    questions: parsedData.questions.map(q => ({
      ...q,
      marks: correctMarks,
      negativeMarks: Math.abs(negativeMarks),
      ...(q.en || q.hi ? { en: q.en || null, hi: q.hi || null } : buildBilingualFields(q.text, q.options, q.passage || null))
    }))
  };

  const sectionalMocks = [];
  const subjectMap = {};

  parsedData.questions.forEach(q => {
    if (!subjectMap[q.subject]) subjectMap[q.subject] = [];
    subjectMap[q.subject].push(q);
  });

  for (const [subjectName, sQuestions] of Object.entries(subjectMap)) {
    const sSections = Array.from(new Set(sQuestions.map(q => q.section)));
    const secDuration = Math.round((fullDuration / (Object.keys(subjectMap).length || 5)));

    const secMock = {
      id: `mock_${crypto.randomUUID()}`,
      title: `${category} - ${subjectName} Sectional Test (${shift} ${examDate})`,
      category, // STRICT ISOLATION
      exam,
      examYear,
      examDate,
      shift,
      shiftTiming,
      slotKey: `${slotKey}__${slug(subjectName)}`,
      fileHash,
      sourceUrl,
      questionSignatures: extractQuestionSignatures(sQuestions),
      mockType: 'SECTIONAL',
      durationMinutes: secDuration || 24,
      totalQuestions: sQuestions.length,
      totalMarks: sQuestions.length * correctMarks,
      markingScheme,
      sections: sSections,
      parentMockId: fullMock.id,
      rules: {
        noSectionSwitch: true,
        sectionalTimer: false,
        timerMinutes: secDuration || 24
      },
      isSolved: true,
      status: 'PENDING_REVIEW',
      isPublished: false,
      isLive: false,
      questions: sQuestions.map((q, idx) => ({
        ...q,
        localQuestionNumber: idx + 1,
        marks: correctMarks,
        negativeMarks: Math.abs(negativeMarks),
        ...(q.en || q.hi ? { en: q.en || null, hi: q.hi || null } : buildBilingualFields(q.text, q.options, q.passage || null))
      }))
    };
    sectionalMocks.push(secMock);
  }

  return {
    fullMock,
    sectionalMocks
  };
}

/**
 * Builds Full Mocks and Sectional Mocks across all detected shifts in a compilation
 */
export function buildMockModelsForMultiShift(parsedMultiShiftData, customOverrides = {}) {
  const allFullMocks = [];
  const allSectionalMocks = [];
  const shifts = parsedMultiShiftData.shifts || [];

  for (const shiftData of shifts) {
    const shiftOverrides = {
      ...customOverrides,
      category: customOverrides.category || shiftData.category,
      exam: customOverrides.exam || shiftData.exam,
      examName: shiftData.examName,
      examDate: shiftData.examDate,
      examYear: shiftData.examYear,
      shift: shiftData.shift,
      shiftTiming: shiftData.shiftTiming,
      durationMinutes: shiftData.exam === 'SSC' ? 60 : (shiftData.exam === 'BANKING' ? 60 : 120),
      correctMarks: shiftData.exam === 'SSC' ? 2 : 1,
      negativeMarks: shiftData.exam === 'SSC' ? -0.50 : -0.25,
      isPYQ: true
    };

    const { fullMock, sectionalMocks } = buildMockModels(shiftData, shiftOverrides);
    if (fullMock) {
      fullMock.isPYQ = true;
      allFullMocks.push(fullMock);
    }
    if (sectionalMocks && sectionalMocks.length > 0) {
      sectionalMocks.forEach(sm => {
        sm.isPYQ = true;
        allSectionalMocks.push(sm);
      });
    }
  }

  return {
    allFullMocks,
    allSectionalMocks,
    totalMocksCount: allFullMocks.length + allSectionalMocks.length
  };
}

export default {
  parseMockPdf,
  parseDigiAlmHtml,
  parseDigiAlmUrl,
  parsePaperFromUrl,
  extractGenericQuestionsFromText,
  parseMultiShiftCompilationText,
  parseQuestionsFromShiftText,
  buildMockModels,
  buildMockModelsForMultiShift,
  identifySubject,
  cleanHtmlText,
  normalizeExamName,
  deriveExamGroup,
  inferShift
};
