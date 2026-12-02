import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';

function sanitizeMockSummary(m) {
  if (!m) return null;
  return {
    id: m.id,
    title: m.title,
    category: m.category,
    exam: m.exam || '',
    examYear: m.examYear,
    examMonth: m.examMonth || '',
    examDate: m.examDate || '',
    shift: m.shift || '',
    shiftTiming: m.shiftTiming || '',
    totalQuestions: m.totalQuestions,
    durationMinutes: m.durationMinutes,
    totalMarks: m.totalMarks,
    sectionsCount: m.sectionsCount || (Array.isArray(m.sections) ? m.sections.length : 0),
    sections: m.sections || [],
    languages: m.languages || ['English', 'Hindi'],
    description: m.description || '',
    difficulty: m.difficulty || 'Moderate',
    mockType: m.mockType || 'FULL',
    isPYQ: Boolean(m.isPYQ),
    isSolved: Boolean(m.isSolved),
    markingScheme: m.markingScheme || { correct: 1, incorrect: -0.25 },
    rules: m.rules || {},
    targetCategories: m.targetCategories || [],
    attemptsFull: m.attemptsFull || 0,
    attemptsSectional: m.attemptsSectional || 0,
    status: m.status,
    isPublished: m.isPublished
  };
}

function stripLangExplanation(langObj) {
  if (!langObj || typeof langObj !== 'object') return undefined;
  const clean = {
    text: langObj.text || '',
    options: Array.isArray(langObj.options) ? langObj.options : []
  };
  if (langObj.passage) clean.passage = langObj.passage;
  return clean;
}

function sanitizePublicQuestion(q, idx) {
  const clean = {
    id: q.id || `q_${idx + 1}`,
    questionNumber: q.questionNumber || idx + 1,
    section: q.section || 'General',
    subject: q.subject || '',
    marks: q.marks || 1,
    negativeMarks: q.negativeMarks !== undefined ? q.negativeMarks : 0.25
  };
  if (q.passage) clean.passage = q.passage;
  if (q.image) clean.image = q.image;
  if (q.en) clean.en = stripLangExplanation(q.en);
  if (q.hi) clean.hi = stripLangExplanation(q.hi);
  if (q.text && !clean.en) clean.text = q.text;
  if (Array.isArray(q.options) && !clean.en) clean.options = q.options;
  return clean;
}

export const getMocks = async (req, res) => {
  try {
    const { category, examYear, shift, letter, search, type } = req.query;

    const mocks = await db.getMocks({
      category,
      examYear,
      shift,
      letter,
      search,
      type,
      summaryOnly: true
    });

    const hasFilters = Boolean(
      (category && category !== 'ALL') ||
      (examYear && examYear !== 'ALL') ||
      (shift && shift !== 'ALL') ||
      (letter && letter !== 'ALL') ||
      (search && search.trim()) ||
      (type && type !== 'ALL')
    );

    const allMocks = hasFilters ? await db.getMocks({ summaryOnly: true }) : mocks;
    const categories = Array.from(new Set(allMocks.map(m => m.category).filter(Boolean))).sort();
    const years = Array.from(new Set(allMocks.map(m => m.examYear).filter(Boolean))).sort((a, b) => b - a);

    return res.json({
      count: mocks.length,
      categories,
      years,
      mocks: mocks.map(sanitizeMockSummary)
    });
  } catch (err) {
    return sendServerError(res, 'Failed to retrieve mocks', err);
  }
};

export const getMockById = async (req, res) => {
  try {
    const { id } = req.params;
    const mock = await db.getMockById(id);

    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const isAdmin = req.user?.role === 'admin';

    // Security Gate: Block public candidates from viewing or attempting unverified pending mocks
    if (!mock.isPublished && !isAdmin) {
      return res.status(403).json({
        error: 'This mock test is pending administrator verification and is not yet published.',
        pendingReview: true
      });
    }

    const rawQuestions = await db.getQuestionsByMockId(mock.id);
    const questions = isAdmin
      ? rawQuestions
      : rawQuestions.map((q, idx) => sanitizePublicQuestion(q, idx));

    return res.json({
      mock: sanitizeMockSummary(mock),
      questions
    });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch mock details', err);
  }
};

export const submitAttempt = async (req, res) => {
  try {
    const { id } = req.params;
    const { answers = {}, timeTakenSeconds = 0 } = req.body;

    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    if (!mock.isPublished && req.user?.role !== 'admin') {
      return res.status(403).json({
        error: 'This mock test is pending administrator verification and cannot be attempted publicly yet.'
      });
    }

    const questions = await db.getQuestionsByMockId(id);
    const markingScheme = mock.markingScheme || { correct: 1, incorrect: -0.25 };

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let rawScore = 0;

    const sectionalSummary = {};
    (mock.sections || []).forEach(sec => {
      sectionalSummary[sec] = {
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        score: 0
      };
    });

    const detailedSolutions = questions.map((q, idx) => {
      const qId = q.id || `q_${idx + 1}`;
      const selectedIndex = answers[qId];
      const isAttempted = selectedIndex !== undefined && selectedIndex !== null;
      const isCorrect = isAttempted && Number(selectedIndex) === Number(q.correctOptionIndex);

      const secName = q.section || (mock.sections && mock.sections[0]) || 'General';
      if (!sectionalSummary[secName]) {
        sectionalSummary[secName] = { total: 0, attempted: 0, correct: 0, incorrect: 0, unattempted: 0, score: 0 };
      }

      sectionalSummary[secName].total += 1;

      if (!isAttempted) {
        unattemptedCount += 1;
        sectionalSummary[secName].unattempted += 1;
      } else if (isCorrect) {
        correctCount += 1;
        const pts = q.marks || markingScheme.correct || 1;
        rawScore += pts;
        sectionalSummary[secName].attempted += 1;
        sectionalSummary[secName].correct += 1;
        sectionalSummary[secName].score += pts;
      } else {
        incorrectCount += 1;
        const neg = Math.abs(q.negativeMarks !== undefined ? q.negativeMarks : (markingScheme.incorrect || 0.25));
        rawScore -= neg;
        sectionalSummary[secName].attempted += 1;
        sectionalSummary[secName].incorrect += 1;
        sectionalSummary[secName].score -= neg;
      }

      return {
        id: qId,
        section: secName,
        questionNumber: q.questionNumber || idx + 1,
        en: q.en,
        hi: q.hi,
        correctOptionIndex: q.correctOptionIndex,
        userSelectedIndex: isAttempted ? Number(selectedIndex) : null,
        isCorrect,
        isAttempted,
        explanation: q.en?.explanation || q.hi?.explanation || q.explanation || 'No explanation provided for this question.'
      };
    });

    const totalQuestions = questions.length;
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? ((correctCount / attemptedCount) * 100).toFixed(1) : '0.0';
    const scoreFormatted = Number(rawScore.toFixed(2));
    const maxMarks = mock.totalMarks || totalQuestions || 1;
    const percentage = maxMarks > 0 ? Number(((rawScore / maxMarks) * 100).toFixed(1)) : 0;

    const peerPoolSize = Math.max(1, (mock.attemptsFull || 0) + (mock.attemptsSectional || 0) + 1);
    const percentile = Number(Math.min(99.8, Math.max(1.0, (percentage * 0.95) + 5.0)).toFixed(1));
    const estimatedRank = Math.max(1, Math.min(peerPoolSize, Math.round(peerPoolSize * (1 - (percentile / 100)))));

    const activeUserId = req.user?.id || 'anonymous';
    const activeUserName = req.user?.name || 'Candidate';
    const activeUserEmail = req.user?.email || null;

    const sectionalSummaryArray = Object.entries(sectionalSummary).map(([section, stats]) => ({
      section,
      totalQuestions: stats.total,
      attempted: stats.attempted,
      correct: stats.correct,
      incorrect: stats.incorrect,
      unattempted: stats.unattempted,
      score: Number(stats.score.toFixed(2))
    }));

    const attemptRecord = await db.recordAttempt({
      mockId: id,
      mockTitle: mock.title,
      examCategory: mock.category,
      mockType: mock.mockType || 'FULL',
      userId: activeUserId,
      userName: activeUserName,
      userEmail: activeUserEmail,
      timeTakenSeconds,
      correctAnswers: correctCount,
      wrongAnswers: incorrectCount,
      unattempted: unattemptedCount,
      score: scoreFormatted,
      maxScore: maxMarks,
      accuracy: Number(accuracy),
      percentile,
      rank: estimatedRank,
      totalCandidates: peerPoolSize,
      totalQuestions,
      sectionScores: sectionalSummaryArray.map(s => ({
        section: s.section,
        score: s.score,
        correct: s.correct,
        wrong: s.incorrect,
        unattempted: s.unattempted
      })),
      answers
    });

    const streak = activeUserId !== 'anonymous'
      ? await db.calculateUserStreak(activeUserId)
      : { currentStreak: 0, longestStreak: 0 };

    return res.json({
      message: 'Mock test submitted and evaluated successfully',
      attemptId: attemptRecord.id,
      mockTitle: mock.title,
      streak,
      metrics: {
        score: scoreFormatted,
        maxMarks,
        accuracy: Number(accuracy),
        percentile,
        estimatedRank,
        totalCandidates: peerPoolSize,
        correct: correctCount,
        incorrect: incorrectCount,
        unattempted: unattemptedCount,
        timeTakenSeconds: Number(timeTakenSeconds) || 0
      },
      sectionalSummary: sectionalSummaryArray,
      detailedSolutions
    });
  } catch (err) {
    return sendServerError(res, 'Failed to process mock attempt', err);
  }
};

export const createMock = async (req, res) => {
  try {
    const { title, category, examYear, shift, totalQuestions, durationMinutes, totalMarks, sections, questions } = req.body;

    if (!title || !category || !examYear || !shift) {
      return res.status(400).json({ error: 'Title, category, examYear, and shift are required.' });
    }

    const newMock = await db.createMock({
      title,
      category,
      examYear: Number(examYear),
      examMonth: 'Current',
      examDate: new Date().toISOString().split('T')[0],
      shift,
      shiftTiming: shift.includes('Shift 1') ? '9-11 AM' : shift.includes('Shift 2') ? '1-3 PM' : '5-7 PM',
      totalQuestions: Number(totalQuestions) || (questions?.length || 20),
      durationMinutes: Number(durationMinutes) || 120,
      totalMarks: Number(totalMarks) || 200,
      sectionsCount: sections?.length || 5,
      sections: sections || ['General Awareness', 'Reasoning', 'Numerical Ability', 'Hindi', 'English'],
      languages: ['English', 'Hindi'],
      description: req.body.description || `Official Mock Exam for ${title}`,
      difficulty: 'Moderate',
      status: 'PENDING_REVIEW',
      isPublished: false,
      isLive: false,
      sourceType: 'MANUAL'
    }, questions || []);

    return res.status(201).json({
      message: 'New mock test created and queued for admin verification before publishing.',
      mock: sanitizeMockSummary(newMock)
    });
  } catch (err) {
    return sendServerError(res, 'Failed to create mock', err);
  }
};
