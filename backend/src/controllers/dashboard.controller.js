import { db } from '../models/db.js';

/**
 * Get Comprehensive User Candidate Dashboard Data:
 * - Profile and verification status
 * - Daily test attempt streak (current and historical longest)
 * - Exam-wise test series with status (ATTEMPTED vs UNATTEMPTED)
 * - "Check Result" and "Reattempt Test" buttons for attempted tests
 * - "Attempt Now" button for unattempted tests
 * - Cumulative performance metrics (average score, best score, accuracy)
 */
export const getUserDashboard = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    // 1. Calculate Daily Streak
    const streak = await db.calculateUserStreak(user.id);

    // 2. Fetch User Attempts
    const attempts = await db.getUserAttempts(user.id);

    // 3. Fetch Exam-wise Test Series with Attempt Status & Action Buttons
    const examWiseData = await db.getExamWiseMocksForUser(user.id);

    // 4. Calculate Aggregate Metrics
    const totalAttempted = attempts.length;
    let totalScore = 0;
    let bestScore = 0;
    let totalAccuracy = 0;
    let totalQuestions = 0;
    let totalTimeSeconds = 0;

    attempts.forEach(a => {
      const score = Number(a.score) || 0;
      totalScore += score;
      if (score > bestScore) bestScore = score;
      totalAccuracy += Number(a.accuracy) || 0;
      totalQuestions += Number(a.totalQuestions) || 0;
      totalTimeSeconds += Number(a.timeTakenSeconds) || 0;
    });

    const averageScore = totalAttempted > 0 ? Number((totalScore / totalAttempted).toFixed(2)) : 0;
    const averageAccuracy = totalAttempted > 0 ? Number((totalAccuracy / totalAttempted).toFixed(1)) : 0;

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        avatar: user.avatar,
        targetExam: user.targetExam,
        isEmailVerified: user.isEmailVerified,
        isMobileVerified: user.isMobileVerified,
        status: user.status,
        createdAt: user.createdAt
      },
      streak: {
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        isActiveToday: streak.isActiveToday,
        lastAttemptDate: streak.lastAttemptDate,
        totalAttemptedDays: streak.totalAttemptedDays,
        recentActiveDates: streak.recentActiveDates
      },
      performance: {
        totalAttemptedMocks: totalAttempted,
        averageScore,
        bestScore,
        averageAccuracy,
        totalQuestionsAnswered: totalQuestions,
        totalTimeSpentMinutes: Math.round(totalTimeSeconds / 60)
      },
      // Exam-wise series with attempted / non-attempted status & dynamic action buttons
      examWiseSeries: examWiseData.series,
      seriesSummary: examWiseData.summary,
      recentAttempts: attempts.slice(0, 5)
    });
  } catch (err) {
    console.error('Error fetching dashboard:', err);
    return res.status(500).json({ error: 'Failed to load user dashboard', details: err.message });
  }
};

/**
 * Get all attempts made by the authenticated user
 */
export const getUserAttempts = async (req, res) => {
  try {
    const user = req.user;
    const attempts = await db.getUserAttempts(user.id);
    return res.json({
      total: attempts.length,
      attempts
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve attempts', details: err.message });
  }
};

/**
 * Get single test attempt result detail
 */
export const getAttemptResult = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const user = req.user;

    const attempt = await db.getAttemptById(attemptId);
    if (!attempt) {
      return res.status(404).json({ error: 'Attempt result not found.' });
    }

    // Only allow owner or admin to view
    if (attempt.userId !== user.id && user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized to view this attempt result.' });
    }

    const mock = db.getMockById(attempt.mockId);

    return res.json({
      attempt,
      mock: mock
        ? {
            id: mock.id,
            title: mock.title,
            category: mock.category,
            examYear: mock.examYear,
            shift: mock.shift,
            totalQuestions: mock.totalQuestions,
            durationMinutes: mock.durationMinutes
          }
        : null
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load attempt result', details: err.message });
  }
};

/**
 * Update User Candidate Profile
 */
export const updateUserProfile = async (req, res) => {
  try {
    const user = req.user;
    const { name, targetExam } = req.body;

    const updates = {};
    if (name && name.trim()) updates.name = name.trim();
    if (targetExam && targetExam.trim()) updates.targetExam = targetExam.trim();

    const updated = await db.updateUser(user.id, updates);

    return res.json({
      message: 'Profile updated successfully',
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
        targetExam: updated.targetExam,
        role: updated.role,
        avatar: updated.avatar
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile', details: err.message });
  }
};
