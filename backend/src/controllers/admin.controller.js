import mongoose from 'mongoose';
import { db } from '../models/db.js';
import { AttemptModel } from '../models/Attempt.model.js';
import { isValidEmail, isValidMobile, normalizeMobile } from '../utils/validators.js';
import { parseMockPdf, parseDigiAlmUrl, parsePaperFromUrl, buildMockModels } from '../utils/pdfParser.js';
import { computeContentHash } from '../utils/deduplication.js';
import { processQuestionsForBank } from '../utils/aiQuestionExtractor.js';
import { checkPatternReadiness, generateTestsFromBank } from '../utils/testGenerator.js';

/**
 * Admin Overview & Analytics Tracker
 * Tracks users data, verification rates, attempts, and active candidates
 */
export const getAdminOverview = async (req, res) => {
  try {
    const allUsersData = await db.getAllUsers({ limit: 10000 });
    const users = allUsersData.users || [];
    const allMocks = await db.getMocks();

    const totalUsers = users.length;
    const candidatesCount = users.filter(u => u.role === 'candidate').length;
    const adminsCount = users.filter(u => u.role === 'admin').length;
    const activeUsers = users.filter(u => u.status === 'active').length;
    const emailVerifiedCount = users.filter(u => u.isEmailVerified).length;
    const mobileVerifiedCount = users.filter(u => u.isMobileVerified).length;
    const pendingVerificationCount = users.filter(u => u.status === 'pending_verification').length;

    // Track total test attempts across all users in MongoDB
    const totalAttempts = await AttemptModel.countDocuments();

    // Count attempts today in MongoDB
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const attemptsToday = await AttemptModel.countDocuments({ attemptedAt: { $gte: todayStart } });

    return res.json({
      metrics: {
        totalUsers,
        candidatesCount,
        adminsCount,
        activeUsers,
        emailVerifiedCount,
        mobileVerifiedCount,
        pendingVerificationCount,
        totalMocksInCatalog: allMocks.length,
        totalAttemptsCompleted: totalAttempts,
        attemptsToday
      },
      system: {
        databaseEngine: mongoose.connection.host?.includes('mongodb.net') ? 'MongoDB Atlas Cluster' : 'MongoDB (Local 27017)',
        databaseName: mongoose.connection.name || 'freemockmaster',
        status: 'Operational',
        timestamp: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return res.status(500).json({ error: 'Failed to generate admin statistics', details: err.message });
  }
};

/**
 * List all users with search, role filters, status filters, and pagination
 */
export const getUsers = async (req, res) => {
  try {
    const { search, role, status, page = 1, limit = 50 } = req.query;

    const result = await db.getAllUsers({
      search,
      role,
      status,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10)
    });

    // Attach attempt counts for each user from MongoDB
    const usersWithStats = await Promise.all(
      result.users.map(async u => {
        const attemptCount = await AttemptModel.countDocuments({ userId: u.id });
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          mobile: u.mobile,
          role: u.role,
          targetExam: u.targetExam,
          status: u.status,
          isEmailVerified: u.isEmailVerified,
          isMobileVerified: u.isMobileVerified,
          loginCount: u.loginCount || 0,
          lastLoginAt: u.lastLoginAt,
          createdAt: u.createdAt,
          totalTestsAttempted: attemptCount
        };
      })
    );

    return res.json({
      users: usersWithStats,
      pagination: result.pagination
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve users', details: err.message });
  }
};

/**
 * View Single User Profile (Admin view)
 */
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await db.findUserById(id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const attempts = await db.getUserAttempts(user.id);
    const streak = await db.calculateUserStreak(user.id);

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        targetExam: user.targetExam,
        avatar: user.avatar,
        status: user.status,
        isEmailVerified: user.isEmailVerified,
        isMobileVerified: user.isMobileVerified,
        loginCount: user.loginCount || 0,
        lastLoginAt: user.lastLoginAt,
        lastLoginIp: user.lastLoginIp,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      },
      activity: {
        totalAttempts: attempts.length,
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        lastAttemptDate: streak.lastAttemptDate,
        recentAttempts: attempts.slice(0, 10)
      }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve user details', details: err.message });
  }
};

/**
 * Change or Edit User Profile (Admin privilege)
 * Admin can update name, mobile, role (candidate/admin), status (active/suspended), targetExam
 */
export const updateUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, mobile, role, status, targetExam, isEmailVerified, isMobileVerified } = req.body;

    const user = await db.findUserById(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found to update.' });
    }

    const updates = {};
    if (name && name.trim()) updates.name = name.trim();
    if (mobile && isValidMobile(mobile)) updates.mobile = normalizeMobile(mobile);
    if (role && ['candidate', 'admin'].includes(role)) updates.role = role;
    if (status && ['active', 'suspended', 'pending_verification'].includes(status)) updates.status = status;
    if (targetExam && targetExam.trim()) updates.targetExam = targetExam.trim();
    if (typeof isEmailVerified === 'boolean') updates.isEmailVerified = isEmailVerified;
    if (typeof isMobileVerified === 'boolean') updates.isMobileVerified = isMobileVerified;

    const updated = await db.updateUser(id, updates);

    return res.json({
      message: `User profile for "${updated.name}" updated successfully.`,
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
        role: updated.role,
        status: updated.status,
        targetExam: updated.targetExam,
        isEmailVerified: updated.isEmailVerified,
        isMobileVerified: updated.isMobileVerified,
        updatedAt: updated.updatedAt
      }
    });
  } catch (err) {
    console.error('Error updating user by admin:', err);
    return res.status(500).json({ error: 'Failed to update user profile', details: err.message });
  }
};

/**
 * Download Users Login Details as CSV
 * STRICT REQUIREMENT: Only user login & identification details are downloaded,
 * NOT test scores, answers, passwords, or attempts data.
 */
export const exportUsersLoginCsv = async (req, res) => {
  try {
    const allUsersData = await db.getAllUsers({ limit: 10000 });
    const users = allUsersData.users || [];

    // Helper to escape CSV fields
    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    // Header strictly for login details
    const headers = [
      'User ID',
      'Full Name',
      'Email Address',
      'Mobile Number',
      'Role',
      'Account Status',
      'Email Verified',
      'Mobile Verified',
      'Total Logins',
      'Last Login Timestamp',
      'Registration Date'
    ];

    const rows = [headers.join(',')];

    users.forEach(u => {
      const row = [
        escapeCsv(u.id),
        escapeCsv(u.name),
        escapeCsv(u.email),
        escapeCsv(u.mobile || 'N/A'),
        escapeCsv(u.role || 'candidate'),
        escapeCsv(u.status || 'active'),
        escapeCsv(u.isEmailVerified ? 'VERIFIED' : 'UNVERIFIED'),
        escapeCsv(u.isMobileVerified ? 'VERIFIED' : 'UNVERIFIED'),
        escapeCsv(u.loginCount || 0),
        escapeCsv(u.lastLoginAt || 'Never'),
        escapeCsv(u.createdAt || '')
      ];
      rows.push(row.join(','));
    });

    const csvContent = rows.join('\r\n');
    const filename = `users_login_details_${new Date().toISOString().split('T')[0]}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

    return res.status(200).send(csvContent);
  } catch (err) {
    console.error('CSV export error:', err);
    return res.status(500).json({ error: 'Failed to export CSV file', details: err.message });
  }
};

/**
 * Parse uploaded PDF or HTML Answer Key file
 * Automatically checks for duplicate files, same exam slots, and high question pattern overlap
 */
export const parseMockPdfFile = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Please upload a valid answer key PDF or HTML file.' });
    }

    const fileHash = computeContentHash(req.file.buffer);
    const parsed = await parseMockPdf(req.file.buffer, req.file.originalname);
    parsed.fileHash = fileHash;

    // Check redundancy against existing mocks
    const { fullMock } = buildMockModels(parsed, { fileHash });
    const redundancy = await db.checkMockRedundancy(fullMock);

    return res.json({
      success: true,
      filename: req.file.originalname,
      fileHash,
      redundancy,
      parsed
    });
  } catch (err) {
    console.error('PDF/HTML parsing error:', err);
    return res.status(500).json({ error: 'Failed to parse mock test file', details: err.message });
  }
};

/**
 * Fetch and Parse DigiALM Answer Key from Live URL
 * Automatically checks for URL duplication and identical question patterns
 */
export const parseMockFromUrl = async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || !url.startsWith('http')) {
      return res.status(400).json({ error: 'Please provide a valid DigiALM Answer Key URL starting with http/https.' });
    }

    const parsed = await parseDigiAlmUrl(url);

    // Check redundancy against existing mocks
    const { fullMock } = buildMockModels(parsed, { sourceUrl: url });
    const redundancy = await db.checkMockRedundancy(fullMock);

    return res.json({
      success: true,
      url,
      redundancy,
      parsed
    });
  } catch (err) {
    console.error('DigiALM URL parsing error:', err);
    return res.status(500).json({ error: 'Failed to fetch and parse DigiALM URL: ' + err.message, details: err.message });
  }
};

/**
 * Publish Full Mock + 5 Sectional Mocks generated from PDF
 * Enforces anti-redundancy: rejects exact duplicate mock tests unless allowOverwrite is explicitly specified
 */
export const publishMocksFromPdf = async (req, res) => {
  try {
    const { parsedData, overrides = {} } = req.body;

    if (!parsedData || !parsedData.questions || parsedData.questions.length === 0) {
      return res.status(400).json({ error: 'Parsed mock data with questions is required.' });
    }

    const { fullMock, sectionalMocks } = buildMockModels(parsedData, overrides);

    // 1. Redundancy Protection Check
    if (!overrides.allowOverwrite) {
      const redundancy = await db.checkMockRedundancy(fullMock);
      if (redundancy.isDuplicate) {
        return res.status(409).json({
          error: `Duplicate Mock Rejected: ${redundancy.reason}`,
          isDuplicate: true,
          redundancy,
          canOverwrite: true,
          message: 'A mock test with this exact question pattern or exam slot already exists in the catalog. To update/replace the existing mock instead of creating a duplicate, enable the Overwrite option.'
        });
      }
    }

    // 2. If allowOverwrite is true and it matches an existing mock, we can reuse or overwrite cleanly
    // Save Full Mock (Combined 120 mins, 200 questions, strict section lock)
    await db.saveMock(fullMock);

    // 3. Save 5 Sectional Mocks (Combined 24 mins, 40 questions in two 20-20 sections)
    for (const secMock of sectionalMocks) {
      await db.saveMock(secMock);
    }

    return res.json({
      success: true,
      message: overrides.allowOverwrite
        ? `Successfully updated existing mock: 1 Full Mock and ${sectionalMocks.length} Sectional Mocks refreshed!`
        : `Successfully generated and published 1 Full Mock (120 min, ${fullMock.totalQuestions} Qs) and ${sectionalMocks.length} Sectional Mocks (24 min each)!`,
      fullMock: {
        id: fullMock.id,
        title: fullMock.title,
        totalQuestions: fullMock.totalQuestions,
        durationMinutes: fullMock.durationMinutes,
        sections: fullMock.sections,
        category: fullMock.category
      },
      sectionalMocks: sectionalMocks.map(s => ({
        id: s.id,
        title: s.title,
        totalQuestions: s.totalQuestions,
        durationMinutes: s.durationMinutes,
        sections: s.sections,
        category: s.category
      }))
    });
  } catch (err) {
    console.error('Publish mocks error:', err);
    return res.status(500).json({ error: 'Failed to publish mock tests', details: err.message });
  }
};

/**
 * Delete a Mock Test
 */
export const deleteMock = async (req, res) => {
  try {
    const { id } = req.params;
    await db.deleteMock(id);
    return res.json({ success: true, message: `Mock test "${id}" deleted.` });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete mock test', details: err.message });
  }
};

/**
 * Clear All Mock Tests
 */
export const clearAllMocks = async (req, res) => {
  try {
    await db.deleteAllMocks();
    return res.json({ success: true, message: 'All mock tests cleared from database.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to clear mock tests', details: err.message });
  }
};

/**
 * 1. GET /api/admin/question-bank
 * Query questions with filters (subject, category, answerStatus, search) and bank statistics
 */
export const getQuestionBank = async (req, res) => {
  try {
    const { subject, category, search, answerStatus, page = 1, limit = 50 } = req.query;

    const [data, stats] = await Promise.all([
      db.getQuestionsFromBank({
        subject,
        category,
        search,
        answerStatus,
        page: parseInt(page, 10) || 1,
        limit: parseInt(limit, 10) || 50
      }),
      db.getQuestionBankStats({ category })
    ]);

    return res.json({
      success: true,
      stats,
      questions: data.questions,
      pagination: data.pagination
    });
  } catch (err) {
    console.error('Failed to get question bank:', err);
    return res.status(500).json({ error: 'Failed to fetch question bank', details: err.message });
  }
};

/**
 * 2. POST /api/admin/question-bank/ingest
 * Ingest questions from uploaded PDF, DigiALM URL, or pre-parsed data directly into Question Bank
 */
export const ingestToQuestionBank = async (req, res) => {
  try {
    let parsedData = null;
    let sourceMeta = {};

    if (req.file) {
      parsedData = await parseMockPdf(req.file.buffer);
      sourceMeta = {
        filename: req.file.originalname,
        category: req.body.category || parsedData.examName
      };
    } else if (req.body.url) {
      const url = req.body.url.trim();
      parsedData = await parsePaperFromUrl(url);
      sourceMeta = {
        url,
        category: req.body.category || parsedData.examName
      };
    } else if (req.body.parsedData) {
      parsedData = req.body.parsedData;
      sourceMeta = {
        category: req.body.category || parsedData.examName
      };
    } else {
      return res.status(400).json({ error: 'Please provide a PDF file, a paper URL, or parsedData.' });
    }

    // Process questions for question bank
    const processed = await processQuestionsForBank(parsedData, sourceMeta);

    // Save to MongoDB Question Bank
    const saveResult = await db.saveQuestionsToBank(processed.questions);

    return res.json({
      success: true,
      message: `Successfully extracted ${processed.totalQuestions} questions into Question Bank (${saveResult.inserted} new, ${saveResult.updated} updated).`,
      examName: processed.examName,
      category: processed.category,
      totalQuestions: processed.totalQuestions,
      subjectBreakdown: processed.subjectBreakdown,
      saveResult
    });
  } catch (err) {
    console.error('Ingest to Question Bank error:', err);
    return res.status(500).json({ error: 'Failed to ingest questions into Question Bank: ' + err.message, details: err.message });
  }
};

/**
 * 3. PATCH /api/admin/question-bank/:id
 * Edit an individual question (text, options, correct answer, status, etc.)
 */
export const updateQuestionInBank = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const updated = await db.updateQuestionInBank(id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Question not found' });
    }

    return res.json({
      success: true,
      message: 'Question updated successfully',
      question: updated
    });
  } catch (err) {
    console.error('Update question error:', err);
    return res.status(500).json({ error: 'Failed to update question', details: err.message });
  }
};

/**
 * 4. DELETE /api/admin/question-bank/:id
 * Remove a question from the question bank
 */
export const deleteQuestionFromBank = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await db.deleteQuestionFromBank(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Question not found' });
    }

    return res.json({
      success: true,
      message: 'Question deleted from Question Bank'
    });
  } catch (err) {
    console.error('Delete question error:', err);
    return res.status(500).json({ error: 'Failed to delete question', details: err.message });
  }
};

/**
 * 5. GET /api/admin/exam-patterns
 * Fetch all available exam patterns
 */
export const getExamPatterns = async (req, res) => {
  try {
    const patterns = await db.getExamPatterns();
    return res.json({ success: true, patterns });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch exam patterns', details: err.message });
  }
};

/**
 * 6. POST /api/admin/exam-patterns
 * Create or update an exam pattern
 */
export const saveExamPattern = async (req, res) => {
  try {
    const pattern = await db.saveExamPattern(req.body);
    return res.json({ success: true, pattern });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save exam pattern', details: err.message });
  }
};

/**
 * 7. POST /api/admin/generate-tests/check-readiness
 * Checks if question bank has enough questions for the selected pattern
 */
export const checkTestGenerationReadiness = async (req, res) => {
  try {
    const { patternId, category } = req.body;
    if (!patternId) {
      return res.status(400).json({ error: 'Pattern ID is required' });
    }

    const pattern = await db.getExamPatternById(patternId);
    if (!pattern) {
      return res.status(404).json({ error: 'Exam pattern not found' });
    }

    const questionBank = await db.getAllBankQuestionsForPattern(category);
    const readiness = checkPatternReadiness(pattern, questionBank);

    return res.json({
      success: true,
      readiness,
      pattern
    });
  } catch (err) {
    console.error('Check readiness error:', err);
    return res.status(500).json({ error: 'Failed to check test generation readiness', details: err.message });
  }
};

/**
 * 8. POST /api/admin/generate-tests
 * Generates mock tests from Question Bank matching exam pattern and publishes to catalog
 */
export const generateTestsFromBankEndpoint = async (req, res) => {
  try {
    const {
      patternId,
      category,
      examName,
      count = 1,
      testType = 'FULL',
      subject,
      allowReuse = false,
      shift = 'Shift 1',
      examDate = new Date().toLocaleDateString('en-GB')
    } = req.body;

    if (!patternId) {
      return res.status(400).json({ error: 'Pattern ID is required' });
    }

    const pattern = await db.getExamPatternById(patternId);
    if (!pattern) {
      return res.status(404).json({ error: 'Exam pattern not found' });
    }

    const questionBank = await db.getAllBankQuestionsForPattern(category);

    const generated = generateTestsFromBank({
      pattern,
      questionBank,
      category: category || pattern.targetCategories?.[0] || 'Assistant Section Officer (ASO)',
      examName: examName || pattern.name,
      count: parseInt(count, 10) || 1,
      testType,
      subject,
      allowReuse: Boolean(allowReuse),
      shift,
      examDate
    });

    // Save generated mocks to MongoDB catalog and tag questions
    for (const m of generated.mocks) {
      await db.saveMock(m);
      await db.tagQuestionsUsedInMock(generated.updatedQuestionIds, m.id);
    }

    return res.json({
      success: true,
      message: `Successfully generated and published ${generated.mocks.length} ${testType === 'FULL' ? 'Full Mock Test(s)' : 'Sectional Drill(s)'}!`,
      count: generated.mocks.length,
      mocks: generated.mocks.map(m => ({
        id: m.id,
        title: m.title,
        totalQuestions: m.totalQuestions,
        durationMinutes: m.durationMinutes,
        sections: m.sections,
        category: m.category,
        mockType: m.mockType
      }))
    });
  } catch (err) {
    console.error('Generate tests error:', err);
    return res.status(400).json({ error: err.message });
  }
};
