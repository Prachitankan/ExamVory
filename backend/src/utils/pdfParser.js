import { createRequire } from 'module';
import { computeContentHash, createSlotKey, extractQuestionSignatures } from './deduplication.js';
const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');

/**
 * Standard DSSSB 5-Subject Mapping & Canonical Ordering
 */
export const DSSSB_SUBJECT_ALIASES = [
  {
    key: 'GA',
    canonical: 'General Awareness',
    patterns: [/general awareness/i, /general studies/i, /samanya jankari/i]
  },
  {
    key: 'GI',
    canonical: 'General Intelligence and Reasoning Ability',
    patterns: [/reasoning/i, /general intelligence/i, /analytical ability/i, /tarkshakti/i]
  },
  {
    key: 'QA',
    canonical: 'Arithmetical and Numerical Ability',
    patterns: [/arithmetic/i, /numerical/i, /quantitative/i, /mathematics/i, /ankganit/i]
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
 * Normalizes exam subject/name into professional DSSSB titles
 */
export function normalizeExamName(rawSubject, originalFilename = '') {
  let name = (rawSubject || '').trim();

  if (!name || name.length < 3) {
    name = (originalFilename || '')
      .replace(/\.(pdf|html|htm)$/i, '')
      .replace(/[-_]/g, ' ')
      .replace(/PYQ|Shift|\d{1,2}\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*\d{4}/gi, '')
      .trim();
  }

  if (!name) name = 'Assistant Section Officer';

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
  if (/mts|multi tasking/i.test(name)) {
    return 'DSSSB Multi Tasking Staff (MTS)';
  }

  return name.toUpperCase().startsWith('DSSSB') ? name : `DSSSB ${name}`;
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
 * Captures 200 questions, green-tick verified options, comprehension passages, and diagrams.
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

      // Extract Comprehension Passage / Direction if present in the question block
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

      // Options matching rightAns and wrngAns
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

      if (correctOptIdx < 0) {
        correctOptIdx = chosenOption !== null ? chosenOption : 0;
      }

      const cleanStatement = cleanHtmlText(rawQText) || `Question ${globalQNum}`;

      // Assemble full display text with passage if available
      let fullQuestionText = cleanStatement;
      if (passage) {
        fullQuestionText = `<strong>Comprehension / Passage:</strong>\n${passage}\n\n<strong>Question:</strong>\n${cleanStatement}`;
      }

      parsedQuestions.push({
        id: `q_${globalQNum}`,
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
 * Parses a TCS iON / DSSSB Answer Key PDF buffer
 */
export async function parseMockPdf(pdfBuffer, originalFilename = '') {
  // If buffer is HTML or text, handle as HTML
  const rawPrefix = pdfBuffer.slice(0, 100).toString('utf8');
  if (rawPrefix.includes('<html') || rawPrefix.includes('<!DOCTYPE') || originalFilename.endsWith('.html') || originalFilename.endsWith('.htm')) {
    return parseDigiAlmHtml(pdfBuffer.toString('utf8'));
  }

  const p = new PDFParse(new Uint8Array(pdfBuffer));
  const doc = await p.load();
  const textResult = await p.getText();
  const fullText = textResult.text || '';

  // 1. Extract Exam Metadata
  const examDateMatch = fullText.match(/Test Date\s*[:\-]?\s*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i);
  const examTimeMatch = fullText.match(/Test Time\s*[:\-]?\s*([0-9]{1,2}:[0-9]{2}\s*(?:AM|PM)\s*-\s*[0-9]{1,2}:[0-9]{2}\s*(?:AM|PM))/i);
  const subjectMatch = fullText.match(/Subject\s*[:\-]?\s*([^\r\n]+)/i);

  const examDate = examDateMatch ? examDateMatch[1].trim() : new Date().toLocaleDateString('en-GB');
  const shiftTiming = examTimeMatch ? examTimeMatch[1].trim() : '09:00 AM - 11:00 AM';
  const examName = normalizeExamName(subjectMatch ? subjectMatch[1].trim() : '', originalFilename);
  const shift = inferShift(shiftTiming);

  // 2. Extract Questions with Green Ticks page by page
  const allParsedQuestions = [];
  let curSectionSubject = 'General Awareness';
  let sectionIndex = 1;
  let localQNum = 0;
  let globalQNum = 1;

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    try {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      let ops = { fnArray: [], argsArray: [] };
      try {
        ops = (await page.getOperatorList()) || { fnArray: [], argsArray: [] };
      } catch (opErr) {
        // Fallback if font or operator list fails on custom PDFs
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
        curSectionSubject = identifySubject(m[1].trim());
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

      if (marker.qNum === 1 && localQNum >= 15) {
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
        id: `q_${globalQNum}`,
        questionNumber: globalQNum,
        subject: curSectionSubject,
        rawSection: `Section ${sectionIndex}`,
        text: cleanQText || `Question ${globalQNum}`,
        options: finalOptions,
        correctOptionIndex: correctOptIdx,
        correctOptionText: finalOptions[correctOptIdx],
        questionId: qId,
        marks: 1,
        negativeMarks: 0.25
      });

      globalQNum++;
    }
  } catch (pageErr) {
    console.warn(`[pdfParser] Warning on page ${pageNum}:`, pageErr.message);
  }
}

  // 3. Subsections mapping
  const subjectGroups = {};
  for (const q of allParsedQuestions) {
    if (!subjectGroups[q.subject]) subjectGroups[q.subject] = [];
    subjectGroups[q.subject].push(q);
  }

  const finalSectionsList = [];
  const finalQuestions = [];
  let finalQNum = 1;

  for (const [subjectName, qList] of Object.entries(subjectGroups)) {
    if (qList.length > 20) {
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
 * Builds Full Mock + 5 Sectional Mocks ready for MongoDB insertion
 */
export function buildMockModels(parsedData, customOverrides = {}) {
  const examName = customOverrides.examName || parsedData.examName;
  const examDate = customOverrides.examDate || parsedData.examDate;
  const shift = customOverrides.shift || parsedData.shift;
  const shiftTiming = customOverrides.shiftTiming || parsedData.shiftTiming;

  // Dynamically resolve category:
  // If exam name contains Assistant Section Officer, assign to ASO category.
  // Otherwise, use the dynamically parsed exam name (e.g. DSSSB DASS Grade II, DSSSB Patwari, etc.)
  // If the category doesn't already exist, it becomes its own category card dynamically!
  let autoCategory = examName;
  if (/assistant section officer/i.test(examName)) {
    autoCategory = 'Assistant Section Officer (ASO)';
  } else if (/dass grade/i.test(examName) || /junior assistant/i.test(examName)) {
    autoCategory = 'DASS Grade II / IV (LDC / Jr. Assistant)';
  } else if (/tgt/i.test(examName)) {
    autoCategory = examName.includes('TGT') ? examName : `TGT ${examName}`;
  } else if (/pgt/i.test(examName)) {
    autoCategory = examName.includes('PGT') ? examName : `PGT ${examName}`;
  } else if (/prt|primary/i.test(examName)) {
    autoCategory = 'PRT / Primary Teacher';
  } else if (/warder|matron/i.test(examName)) {
    autoCategory = 'Warder / Matron (Prisons)';
  } else if (/patwari/i.test(examName)) {
    autoCategory = 'Patwari / Head Clerk';
  } else if (/mts|multi tasking/i.test(examName)) {
    autoCategory = 'Multi Tasking Staff (MTS)';
  }

  const category = customOverrides.category || autoCategory;

  const yearMatch = examDate.match(/[0-9]{4}/);
  const examYear = yearMatch ? parseInt(yearMatch[0], 10) : new Date().getFullYear();

  const slug = (str) =>
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const dateSlug = examDate.replace(/[\/\-]/g, '');
  const baseId = `mock-${slug(examName)}-${dateSlug}-${slug(shift)}`;

  // Deduplication & Anti-Redundancy Keys
  const fileHash = customOverrides.fileHash || parsedData.fileHash || null;
  const sourceUrl = customOverrides.sourceUrl || parsedData.sourceUrl || null;
  const slotKey = createSlotKey(category, examDate, shift);
  const questionSignatures = extractQuestionSignatures(parsedData.questions);

  // 1. FULL MOCK TEST CONFIGURATION
  // Combined 120 Minutes, No Section Switch Allowed
  const fullMock = {
    id: `${baseId}-full`,
    title: `${examName} CBT Full Mock Paper - ${shift} (${examDate})`,
    category,
    exam: 'DSSSB',
    examYear,
    examDate,
    shift,
    shiftTiming,
    slotKey,
    fileHash,
    sourceUrl,
    questionSignatures,
    mockType: 'FULL',
    durationMinutes: 120, // Combined 120 minutes total (no sectional timer)
    totalQuestions: parsedData.questions.length,
    totalMarks: parsedData.questions.length,
    markingScheme: { correct: 1, incorrect: -0.25 },
    sections: parsedData.sections,
    rules: {
      noSectionSwitch: true, // Strict section sequencing: no jumping between sections
      sectionalTimer: false, // Combined 120 min timer
      timerMinutes: 120
    },
    isSolved: true,
    isLive: true,
    questions: parsedData.questions.map(q => {
      const isHindiText = /[\u0900-\u097F]/.test(q.text);
      return {
        ...q,
        en: {
          text: q.text,
          passage: q.passage || null,
          options: q.options
        },
        hi: {
          text: q.text,
          passage: q.passage || null,
          options: q.options
        }
      };
    })
  };

  // 2. 5 SECTIONAL MOCKS CONFIGURATION
  // 40 questions divided in two 20-20 sections, combined 24 Minutes Timer
  const sectionalMocks = [];
  const subjectMap = {};

  parsedData.questions.forEach(q => {
    if (!subjectMap[q.subject]) subjectMap[q.subject] = [];
    subjectMap[q.subject].push(q);
  });

  for (const [subjectName, sQuestions] of Object.entries(subjectMap)) {
    const sSections = Array.from(new Set(sQuestions.map(q => q.section)));
    const secMock = {
      id: `${baseId}-${slug(subjectName)}-sec`,
      title: `${examName} - ${subjectName} Sectional Test (${shift} ${examDate})`,
      category,
      exam: 'DSSSB',
      examYear,
      examDate,
      shift,
      shiftTiming,
      slotKey: `${slotKey}__${slug(subjectName)}`,
      fileHash,
      sourceUrl,
      questionSignatures: extractQuestionSignatures(sQuestions),
      mockType: 'SECTIONAL',
      durationMinutes: 24, // 24 Minutes total timer for 40 questions
      totalQuestions: sQuestions.length,
      totalMarks: sQuestions.length,
      markingScheme: { correct: 1, incorrect: -0.25 },
      sections: sSections,
      parentMockId: fullMock.id,
      rules: {
        noSectionSwitch: true, // Strict section sequencing within the 2 subsections
        sectionalTimer: false,
        timerMinutes: 24
      },
      isSolved: true,
      isLive: true,
      questions: sQuestions.map((q, idx) => ({
        ...q,
        localQuestionNumber: idx + 1,
        en: {
          text: q.text,
          passage: q.passage || null,
          options: q.options
        },
        hi: {
          text: q.text,
          passage: q.passage || null,
          options: q.options
        }
      }))
    };
    sectionalMocks.push(secMock);
  }

  return {
    fullMock,
    sectionalMocks
  };
}

export default {
  parseMockPdf,
  parseDigiAlmHtml,
  parseDigiAlmUrl,
  parsePaperFromUrl,
  buildMockModels,
  identifySubject,
  cleanHtmlText,
  normalizeExamName,
  inferShift
};
