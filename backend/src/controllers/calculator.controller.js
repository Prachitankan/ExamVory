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

export const calculateRank = async (req, res) => {
  try {
    const { url, examType = 'DSSSB', category = 'UR' } = req.body || {};

    if (!url || !url.trim()) {
      return res.status(400).json({
        error: 'Please enter a valid official DigiALM response sheet URL.'
      });
    }

    const cleanUrl = url.trim();
    if (!validatePublicHttpUrl(cleanUrl)) {
      return res.status(400).json({
        error: 'Invalid response sheet URL. Please paste a valid public https:// exam answer key link.'
      });
    }

    let parsed;
    try {
      parsed = await parseDigiAlmUrl(cleanUrl);
    } catch (fetchErr) {
      return res.status(400).json({
        error: 'Unable to download or parse the provided response sheet URL. Verify that the official link is still active.'
      });
    }

    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return res.status(400).json({
        error: 'No valid questions or chosen options were found at this URL. Only official DigiALM response sheets are supported.'
      });
    }

    const isSscPattern = String(examType).toUpperCase().includes('SSC');
    const correctMark = isSscPattern ? 2 : 1;
    const negativeMark = isSscPattern ? 0.5 : 0.25;

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    const sectionMap = {};

    for (const q of parsed.questions) {
      const secName = q.section || q.subject || 'General';
      if (!sectionMap[secName]) {
        sectionMap[secName] = { section: secName, total: 0, attempted: 0, correct: 0, incorrect: 0, score: 0 };
      }
      sectionMap[secName].total += 1;

      if (q.chosenOption === null || q.chosenOption === undefined) {
        unattempted += 1;
      } else if (Number(q.chosenOption) === Number(q.correctOptionIndex)) {
        correct += 1;
        sectionMap[secName].attempted += 1;
        sectionMap[secName].correct += 1;
        sectionMap[secName].score += correctMark;
      } else {
        incorrect += 1;
        sectionMap[secName].attempted += 1;
        sectionMap[secName].incorrect += 1;
        sectionMap[secName].score -= negativeMark;
      }
    }

    const totalQuestions = parsed.questions.length;
    const totalAttempted = correct + incorrect;
    const positiveMarks = Number((correct * correctMark).toFixed(2));
    const negativeMarks = Number((incorrect * negativeMark).toFixed(2));
    const rawScore = Number((positiveMarks - negativeMarks).toFixed(2));
    const accuracy = totalAttempted > 0 ? Number(((correct / totalAttempted) * 100).toFixed(2)) : 0;

    const sectionalBreakdown = Object.values(sectionMap).map((sec) => ({
      ...sec,
      score: Number(sec.score.toFixed(2))
    }));

    return res.json({
      success: true,
      message: 'Official response sheet evaluated successfully',
      data: {
        candidateName: 'Candidate',
        rollNumber: 'Extracted from Sheet',
        examName: parsed.examName || `${examType} Examination`,
        examDate: parsed.examDate || '',
        shift: parsed.shift || 'Shift 1',
        category: category || 'UR',
        totalQuestions,
        totalAttempted,
        correct,
        incorrect,
        unattempted,
        positiveMarks,
        negativeMarks,
        rawScore,
        normalizedScore: rawScore,
        accuracy,
        estimatedRankOverall: 'N/A',
        estimatedRankCategory: 'N/A',
        totalCandidatesInPool: 0,
        expectedCutoff: 'N/A',
        verdict: 'Score evaluated directly from official answer key HTML.',
        status: `Evaluated (${rawScore} / ${totalQuestions * correctMark})`,
        sectionalBreakdown
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to process response sheet', err);
  }
};
