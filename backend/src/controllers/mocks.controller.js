import { db } from '../models/db.js';

export const getMocks = async (req, res) => {
  try {
    const { category, examYear, shift, letter, search, type } = req.query;

    const mocks = await db.getMocks({
      category,
      examYear,
      shift,
      letter,
      search,
      type
    });

    // Provide categories list and years list for frontend filters
    const allMocks = await db.getMocks();
    const categories = Array.from(new Set(allMocks.map(m => m.category))).sort();
    const years = Array.from(new Set(allMocks.map(m => m.examYear))).sort((a, b) => b - a);

    return res.json({
      count: mocks.length,
      categories,
      years,
      mocks
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve mocks', details: err.message });
  }
};

export const getMockById = async (req, res) => {
  try {
    const { id } = req.params;
    const mock = await db.getMockById(id);

    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const questions = await db.getQuestionsByMockId(id);

    return res.json({
      mock,
      questions
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch mock details', details: err.message });
  }
};

export const submitAttempt = async (req, res) => {
  try {
    const { id } = req.params;
    const { answers = {}, timeTakenSeconds = 0, candidateName = 'Aspirant', userId } = req.body;

    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const questions = await db.getQuestionsByMockId(id);
    const markingScheme = mock.markingScheme || { correct: 1, incorrect: -0.25 };

    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let rawScore = 0;

    const sectionalSummary = {};
    mock.sections.forEach(sec => {
      sectionalSummary[sec] = {
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        score: 0
      };
    });

    const detailedSolutions = questions.map(q => {
      const selectedIndex = answers[q.id];
      const isAttempted = selectedIndex !== undefined && selectedIndex !== null;
      const isCorrect = isAttempted && Number(selectedIndex) === Number(q.correctOptionIndex);

      const secName = q.section || mock.sections[0] || 'General';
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
        const neg = Math.abs(q.negativeMarks || markingScheme.incorrect || 0.25);
        rawScore -= neg;
        sectionalSummary[secName].attempted += 1;
        sectionalSummary[secName].incorrect += 1;
        sectionalSummary[secName].score -= neg;
      }

      return {
        id: q.id,
        section: secName,
        questionNumber: q.questionNumber,
        en: q.en,
        hi: q.hi,
        correctOptionIndex: q.correctOptionIndex,
        userSelectedIndex: isAttempted ? Number(selectedIndex) : null,
        isCorrect,
        isAttempted,
        explanation: q.en?.explanation || q.hi?.explanation || 'Official DSSSB verified answer key solution.'
      };
    });

    // Net metrics
    const totalQuestions = questions.length;
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? ((correctCount / attemptedCount) * 100).toFixed(1) : '0.0';
    const scoreFormatted = Number(rawScore.toFixed(2));
    const maxMarks = mock.totalMarks || totalQuestions;
    const percentage = Number(((rawScore / maxMarks) * 100).toFixed(1));

    // Simulated rank calculation based on peer pool
    const peerPoolSize = (mock.attemptsFull || 2500) + 1;
    let percentile = Math.min(99.8, Math.max(15.0, (percentage * 0.95) + 5.0));
    let estimatedRank = Math.max(1, Math.round(peerPoolSize * (1 - (percentile / 100))));

    // Identify authenticated user or provided userId
    const activeUserId = req.user?.id || userId || 'usr_cand_1';
    const activeUserName = req.user?.name || candidateName || 'Candidate';
    const activeUserEmail = req.user?.email || null;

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
      percentile: Number(percentile.toFixed(1)),
      rank: estimatedRank,
      totalCandidates: peerPoolSize,
      totalQuestions,
      sectionScores: Object.keys(sectionalSummary).map(sec => ({
        section: sec,
        score: sectionalSummary[sec].score,
        correct: sectionalSummary[sec].correct,
        wrong: sectionalSummary[sec].incorrect,
        unattempted: sectionalSummary[sec].unattempted
      })),
      answers
    });

    // Calculate updated streak after this attempt
    const streak = await db.calculateUserStreak(activeUserId);

    return res.json({
      message: 'Mock test submitted and evaluated successfully',
      attemptId: attemptRecord.id,
      mockTitle: mock.title,
      streak,
      score: scoreFormatted,
      maxMarks,
      maxScore: maxMarks,
      accuracy: Number(accuracy),
      percentile: Number(percentile.toFixed(1)),
      estimatedRank,
      rank: estimatedRank,
      peerPoolSize,
      totalCandidates: peerPoolSize,
      correctCount,
      correctAnswers: correctCount,
      incorrectCount,
      wrongAnswers: incorrectCount,
      unattemptedCount,
      unattempted: unattemptedCount,
      sectionalSummary,
      detailedSolutions
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to process mock attempt', details: err.message });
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
      sections: sections || ["General Awareness", "Reasoning", "Numerical Ability", "Hindi", "English"],
      languages: ["English", "Hindi"],
      description: req.body.description || `Official Mock Exam for ${title}`,
      difficulty: "Moderate"
    }, questions || []);

    return res.status(201).json({
      message: 'New mock test created successfully',
      mock: newMock
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create mock', details: err.message });
  }
};
