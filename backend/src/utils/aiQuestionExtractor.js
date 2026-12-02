import { parseMockPdf, identifySubject, cleanHtmlText, DSSSB_SUBJECT_ALIASES } from './pdfParser.js';
import { redactSensitiveText } from '../config/security.js';
import crypto from 'crypto';

/**
 * Infer subject and topic from question text using rule-based heuristics
 */
export function inferTopicAndSubject(questionText, rawSubject = '') {
  let subject = rawSubject ? identifySubject(rawSubject) : 'General Awareness';
  let topic = 'General';
  let difficulty = 'moderate';

  const textLower = (questionText || '').toLowerCase();

  // 1. Math / Numerical Ability heuristics
  if (
    /percent|ratio|proportion|simple interest|compound interest|profit|loss|speed|distance|time and work|average|hcf|lcm|algebra|geometry|trigonometry|mensuration|cylinder|sphere|triangle|quadrilateral|percentage/i.test(
      textLower
    ) ||
    /प्रतिशत|अनुपात|ब्याज|लाभ|हानि|गति|दूरी|समय और कार्य|औसत|क्षेत्रमिति/i.test(textLower)
  ) {
    subject = 'Arithmetical and Numerical Ability';
    if (/percent|प्रतिशत/i.test(textLower)) topic = 'Percentage';
    else if (/profit|loss|लाभ|हानि/i.test(textLower)) topic = 'Profit & Loss';
    else if (/interest|ब्याज/i.test(textLower)) topic = 'Simple & Compound Interest';
    else if (/ratio|proportion|अनुपात/i.test(textLower)) topic = 'Ratio & Proportion';
    else if (/speed|distance|time|गति|दूरी/i.test(textLower)) topic = 'Speed, Time & Distance';
    else if (/work|कार्य/i.test(textLower)) topic = 'Time & Work';
    else if (/average|औसत/i.test(textLower)) topic = 'Average';
    else topic = 'Arithmetic';
  }
  // 2. Reasoning / Intelligence Ability heuristics
  else if (
    /analogy|series|syllogism|blood relation|direction|coding|decoding|venn diagram|mirror image|paper folding|odd one out|classification/i.test(
      textLower
    ) ||
    /श्रृंखला|समानता|रक्त संबंध|दिशा|कोडिंग|डिकोडिंग|वेन आरेख/i.test(textLower)
  ) {
    subject = 'General Intelligence and Reasoning Ability';
    if (/series|श्रृंखला/i.test(textLower)) topic = 'Series Completion';
    else if (/relation|संबंध/i.test(textLower)) topic = 'Blood Relations';
    else if (/direction|दिशा/i.test(textLower)) topic = 'Direction Sense';
    else if (/coding|decoding|कोडिंग/i.test(textLower)) topic = 'Coding-Decoding';
    else if (/analogy|समानता/i.test(textLower)) topic = 'Analogy';
    else topic = 'Logical Reasoning';
  }
  // 3. Hindi Language heuristics
  else if (
    /[\u0900-\u097F]/.test(textLower) &&
    (/पर्यायवाची|विलोम|मुहावरा|संधि|समास|अलंकार|गद्यांश|शुद्ध वर्तनी|तत्सम|तद्भव|संज्ञा|सर्वनाम|क्रिया/i.test(
      textLower
    ) || rawSubject.toLowerCase().includes('hindi'))
  ) {
    subject = 'Hindi Language and Comprehension';
    if (/पर्यायवाची/i.test(textLower)) topic = 'पर्यायवाची शब्द';
    else if (/विलोम/i.test(textLower)) topic = 'विलोम शब्द';
    else if (/मुहावरा|लोकोक्ति/i.test(textLower)) topic = 'मुहावरे और लोकोक्तियाँ';
    else if (/संधि/i.test(textLower)) topic = 'संधि';
    else if (/समास/i.test(textLower)) topic = 'समास';
    else if (/गद्यांश/i.test(textLower)) topic = 'अपठित गद्यांश';
    else topic = 'हिन्दी व्याकरण';
  }
  // 4. English Language heuristics
  else if (
    /synonym|antonym|idiom|phrase|one word substitution|comprehension|cloze test|active passive|direct indirect|preposition|tense|error detection/i.test(
      textLower
    ) || rawSubject.toLowerCase().includes('english')
  ) {
    subject = 'English Language and Comprehension';
    if (/synonym/i.test(textLower)) topic = 'Synonyms';
    else if (/antonym/i.test(textLower)) topic = 'Antonyms';
    else if (/idiom|phrase/i.test(textLower)) topic = 'Idioms & Phrases';
    else if (/error|spotting/i.test(textLower)) topic = 'Error Detection';
    else if (/comprehension|passage/i.test(textLower)) topic = 'Reading Comprehension';
    else topic = 'English Grammar';
  }
  // 5. General Awareness / Samanya Jankari
  else {
    subject = identifySubject(rawSubject) || 'General Awareness';
    if (/article|constitution|amendment|president|parliament|संविधान|अनुच्छेद/i.test(textLower))
      topic = 'Indian Polity & Constitution';
    else if (/history|dynasty|battle|mughal|british|harappa|इतिहास/i.test(textLower))
      topic = 'History & Culture';
    else if (/river|mountain|capital|sanctuary|plateau|भूगोल|नदी/i.test(textLower))
      topic = 'Geography';
    else if (/gdp|inflation|rbi|budget|economy|अर्थव्यवस्था/i.test(textLower))
      topic = 'Indian Economy';
    else if (/nobel|award|olympics|isro|chief minister|governor|current|हाल ही में/i.test(textLower))
      topic = 'Current Affairs & Static GK';
    else topic = 'General Knowledge';
  }

  // Difficulty estimate based on length & complexity
  if (textLower.length > 250 || /statement 1|statement 2|which of the following are correct/i.test(textLower)) {
    difficulty = 'hard';
  } else if (textLower.length < 75) {
    difficulty = 'easy';
  }

  return { subject, topic, difficulty };
}

/**
 * AI-enhanced classification using Google Gemini API if GEMINI_API_KEY is configured
 */
export async function enhanceWithGeminiIfAvailable(questionsTextSlice) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `You are an expert Indian competitive exam (DSSSB, SSC, Railways) paper classifier.
Analyze the following questions and return a strict JSON array of objects with these exact keys:
[
  {
    "questionNumber": 1,
    "subject": "General Awareness | General Intelligence and Reasoning Ability | Arithmetical and Numerical Ability | Hindi Language and Comprehension | English Language and Comprehension",
    "topic": "Specific Topic Name (e.g. Percentage, Indian Polity, Analogy, Synonyms)",
    "difficulty": "easy | moderate | hard",
    "answerStatus": "confirmed | uncertain | missing",
    "confidence": 0.95
  }
]
Questions to classify:
${questionsTextSlice}
Return ONLY valid JSON with no markdown fences.`;

    // Third-party Gemini call sends ONLY anonymized exam question text slice (no user PII, tokens, or DB records)
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (candidateText) {
      return JSON.parse(candidateText);
    }
  } catch (err) {
    console.warn('[AI Question Extractor] Gemini enhancement skipped:', redactSensitiveText(err.message));
  }
  return null;
}

/**
 * Universal Question Processor for adding to the Question Bank
 * Takes extracted questions from pdfParser, classifies them, enriches with metadata,
 * generates unique IDs, and assigns answer confirmation statuses.
 */
export async function processQuestionsForBank(parsedResult, meta = {}) {
  const rawQuestions = parsedResult.questions || [];
  const sourceFilename = meta.filename || 'uploaded_paper.pdf';
  const sourceUrl = meta.url || parsedResult.sourceUrl || '';
  const examName = meta.examName || parsedResult.examName || 'DSSSB Combined Exam';
  const category = meta.category || parsedResult.examName || 'Assistant Section Officer (ASO)';

  const processedQuestions = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    const qStatement = q.statementOnly || q.text || `Question ${i + 1}`;
    const classification = inferTopicAndSubject(qStatement, q.subject);

    // Format options into key-value pairs (A, B, C, D)
    const formattedOptions = (q.options || []).map((opt, optIdx) => {
      const keys = ['A', 'B', 'C', 'D', 'E'];
      return {
        key: keys[optIdx] || String(optIdx + 1),
        text: String(opt).trim()
      };
    });

    while (formattedOptions.length < 4) {
      const keys = ['A', 'B', 'C', 'D'];
      formattedOptions.push({
        key: keys[formattedOptions.length],
        text: `Option ${formattedOptions.length + 1}`
      });
    }

    const optKeys = ['A', 'B', 'C', 'D'];
    const correctIdx = typeof q.correctOptionIndex === 'number' && q.correctOptionIndex >= 0 ? q.correctOptionIndex : 0;
    const correctAnswerKey = optKeys[correctIdx] || 'A';

    // Determine answer confirmation status
    let answerStatus = 'confirmed';
    if (q.chosenOption === null && q.correctOptionIndex === undefined) {
      answerStatus = 'missing';
    } else if (q.chosenOption !== null && q.correctOptionIndex === q.chosenOption) {
      answerStatus = 'confirmed';
    }

    // Generate deterministic content hash for question deduplication
    const contentHash = crypto
      .createHash('sha256')
      .update(qStatement.toLowerCase().replace(/[^a-z0-9]/g, ''))
      .digest('hex')
      .slice(0, 16);

    const questionId = `qb_${crypto.randomUUID()}`;

    processedQuestions.push({
      id: questionId,
      questionText: qStatement,
      passage: q.passage || null,
      options: formattedOptions,
      correctAnswer: correctAnswerKey,
      correctOptionIndex: correctIdx,
      answerStatus,
      subject: classification.subject,
      topic: classification.topic,
      difficulty: classification.difficulty,
      examName,
      category,
      confidence: answerStatus === 'confirmed' ? 0.98 : 0.65,
      marks: q.marks || 1,
      negativeMarks: q.negativeMarks || 0.25,
      source: {
        filename: sourceFilename,
        page: q.page || 1,
        url: sourceUrl,
        uploadedAt: new Date()
      },
      isValidated: answerStatus === 'confirmed',
      usedInMockIds: []
    });
  }

  return {
    examName,
    category,
    totalQuestions: processedQuestions.length,
    subjectBreakdown: calculateSubjectBreakdown(processedQuestions),
    questions: processedQuestions
  };
}

/**
 * Calculates subject breakdown counts for a question set
 */
export function calculateSubjectBreakdown(questions) {
  const breakdown = {};
  for (const q of questions) {
    const s = q.subject || 'General Awareness';
    if (!breakdown[s]) {
      breakdown[s] = { total: 0, confirmed: 0, pending: 0 };
    }
    breakdown[s].total += 1;
    if (q.answerStatus === 'confirmed') breakdown[s].confirmed += 1;
    else breakdown[s].pending += 1;
  }
  return breakdown;
}

export default {
  inferTopicAndSubject,
  enhanceWithGeminiIfAvailable,
  processQuestionsForBank,
  calculateSubjectBreakdown
};
