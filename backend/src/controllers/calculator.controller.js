import { parseDigiAlmUrl } from '../utils/pdfParser.js';
import { sendServerError } from '../config/security.js';

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^\[::1\]$/i
];

function validatePublicHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    if (BLOCKED_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) return false;
    return true;
  } catch {
    return false;
  }
}

const SAFE_SCORE_PERCENT_BY_CATEGORY = {
  UR: 80,
  GENERAL: 80,
  OBC: 75,
  SC: 55,
  ST: 55
};

const VALID_CATEGORIES = new Set(['UR', 'OBC', 'SC', 'ST', 'EWS']);

function isDsssbExam(examName, cleanUrl) {
  if (/\bdsssb\b/i.test(String(examName || ''))) return true;
  try {
    const parsedUrl = new URL(cleanUrl);
    return /\bdsssb\b/i.test(`${parsedUrl.hostname}${parsedUrl.pathname}`);
  } catch {
    return /\bdsssb\b/i.test(String(cleanUrl || ''));
  }
}

export const calculateRank = async (req, res) => {
  try {
    const {
      url,
      examName: rawExamName = '',
      marksPerQuestion: rawMarksPerQuestion,
      negativeMarking: rawNegativeMarking,
      category: rawCategory = 'UR'
    } = req.body || {};

    if (!url || !String(url).trim()) {
      return res.status(400).json({
        error: 'Please enter a valid official answer key / response sheet URL.'
      });
    }

    const cleanUrl = String(url).trim();
    if (!validatePublicHttpUrl(cleanUrl)) {
      return res.status(400).json({
        error: 'Invalid response sheet URL. Please paste a valid public https:// exam answer key link.'
      });
    }

    const cleanExamName = String(rawExamName || '').trim().slice(0, 120);
    if (isDsssbExam(cleanExamName, cleanUrl)) {
      return res.status(400).json({
        error: 'DSSSB exams are not supported in the Rank Calculator because DSSSB answer keys do not show candidate selected responses.'
      });
    }

    if (!cleanExamName || cleanExamName.length < 2) {
      return res.status(400).json({
        error: 'Please enter the exam name (for example: SSC CGL Tier-1, RRB NTPC).'
      });
    }

    const marksPerQuestion = Number(rawMarksPerQuestion);
    if (!Number.isFinite(marksPerQuestion) || marksPerQuestion <= 0 || marksPerQuestion > 20) {
      return res.status(400).json({
        error: 'Please enter valid marks per question (greater than 0 and up to 20).'
      });
    }

    const negativeMarking = Number(rawNegativeMarking);
    if (!Number.isFinite(negativeMarking) || negativeMarking < 0 || negativeMarking > 10) {
      return res.status(400).json({
        error: 'Please enter valid negative marking per wrong answer (0 to 10).'
      });
    }

    const category = String(rawCategory || 'UR').trim().toUpperCase();
    const normalizedCategory = VALID_CATEGORIES.has(category) ? category : 'UR';

    let parsed;
    try {
      parsed = await parseDigiAlmUrl(cleanUrl);
    } catch {
      return res.status(400).json({
        error: 'Unable to download or parse the provided response sheet URL. Verify that the official link is still active.'
      });
    }

    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return res.status(400).json({
        error: 'No valid questions were found at this URL. Only official DigiALM / TCS iON response sheets with candidate responses are supported.'
      });
    }

    if (/\bdsssb\b/i.test(String(parsed.examName || ''))) {
      return res.status(400).json({
        error: 'DSSSB exams are not supported in the Rank Calculator because DSSSB answer keys do not show candidate selected responses.'
      });
    }

    const hasAnyCandidateResponse = parsed.questions.some(
      (q) => q.chosenOption !== null && q.chosenOption !== undefined
    );
    if (!hasAnyCandidateResponse) {
      return res.status(400).json({
        error: 'No candidate selected responses ("Chosen Option") were found in this answer key link. Exams like DSSSB that hide user responses cannot be scored here.'
      });
    }

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let unverified = 0;
    const sectionMap = {};

    for (const q of parsed.questions) {
      const secName = q.section || q.subject || 'General';
      if (!sectionMap[secName]) {
        sectionMap[secName] = { section: secName, total: 0, attempted: 0, correct: 0, incorrect: 0, unattempted: 0, score: 0 };
      }
      sectionMap[secName].total += 1;

      if (q.hasAnswerKey === false) {
        unverified += 1;
        continue;
      }

      if (q.chosenOption === null || q.chosenOption === undefined) {
        unattempted += 1;
        sectionMap[secName].unattempted += 1;
      } else if (Number(q.chosenOption) === Number(q.correctOptionIndex)) {
        correct += 1;
        sectionMap[secName].attempted += 1;
        sectionMap[secName].correct += 1;
        sectionMap[secName].score += marksPerQuestion;
      } else {
        incorrect += 1;
        sectionMap[secName].attempted += 1;
        sectionMap[secName].incorrect += 1;
        sectionMap[secName].score -= negativeMarking;
      }
    }

    const totalQuestions = parsed.questions.length;
    const scoredQuestions = totalQuestions - unverified;
    if (scoredQuestions === 0) {
      return res.status(400).json({
        error: 'Official correct answers could not be identified in this HTML link.'
      });
    }

    const totalAttempted = correct + incorrect;
    const totalMarks = Number((scoredQuestions * marksPerQuestion).toFixed(2));
    const positiveMarks = Number((correct * marksPerQuestion).toFixed(2));
    const negativeMarks = Number((incorrect * negativeMarking).toFixed(2));
    const finalMarks = Number((positiveMarks - negativeMarks).toFixed(2));
    const scorePercentage = totalMarks > 0 ? Number(((finalMarks / totalMarks) * 100).toFixed(2)) : 0;
    const accuracy = totalAttempted > 0 ? Number(((correct / totalAttempted) * 100).toFixed(2)) : 0;

    const safeScorePercent = SAFE_SCORE_PERCENT_BY_CATEGORY[normalizedCategory] ?? null;
    const safeScore =
      safeScorePercent !== null ? Number(((totalMarks * safeScorePercent) / 100).toFixed(2)) : null;
    const marksGap = safeScore !== null ? Number((finalMarks - safeScore).toFixed(2)) : null;
    const isSafeScore = safeScore !== null ? finalMarks >= safeScore : null;

    let status = `Evaluated (${finalMarks} / ${totalMarks})`;
    let verdict = 'Score calculated from your official answer key responses.';
    if (safeScore !== null) {
      if (isSafeScore) {
        status = 'Safe Score Achieved';
        verdict = `${marksGap.toFixed(2)} marks above the ${safeScorePercent}% safe score (${safeScore} / ${totalMarks}) for ${normalizedCategory}.`;
      } else {
        status = 'Below Safe Score';
        verdict = `${Math.abs(marksGap).toFixed(2)} marks below the ${safeScorePercent}% safe score (${safeScore} / ${totalMarks}) for ${normalizedCategory}.`;
      }
    } else {
      verdict = 'No separate EWS safe-score percentage is configured (UR reference is 80%).';
    }

    const sectionalBreakdown = Object.values(sectionMap).map((sec) => ({
      ...sec,
      score: Number(sec.score.toFixed(2))
    }));

    return res.json({
      success: true,
      message: 'Official response sheet evaluated successfully',
      data: {
        examName: cleanExamName,
        detectedExamName: parsed.examName || '',
        examDate: parsed.examDate || '',
        shift: parsed.shift || '',
        category: normalizedCategory,
        marksPerQuestion,
        negativeMarking,
        totalQuestions,
        scoredQuestions,
        unverified,
        totalAttempted,
        correct,
        incorrect,
        unattempted,
        totalMarks,
        positiveMarks,
        negativeMarks,
        rawScore: finalMarks,
        finalMarks,
        scorePercentage,
        accuracy,
        safeScorePercent,
        safeScore,
        marksGap,
        isSafeScore,
        verdict,
        status,
        sectionalBreakdown
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to process response sheet', err);
  }
};
