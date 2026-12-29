import crypto from 'crypto';
import mongoose from 'mongoose';
import { db } from '../models/db.js';
import { sendServerError } from '../config/security.js';
import { AttemptModel } from '../models/Attempt.model.js';
import { isValidEmail, isValidMobile, normalizeMobile } from '../utils/validators.js';
import { parseMockPdf, parseDigiAlmUrl, parsePaperFromUrl, buildMockModels, buildMockModelsForMultiShift, deriveExamGroup } from '../utils/pdfParser.js';
import { computeContentHash, extractQuestionSignatures } from '../utils/deduplication.js';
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
    const allMocks = await db.getMocks({ includeUnpublished: true });
    const publishedMocksCount = allMocks.filter(m => m.isPublished).length;
    const pendingMocksCount = allMocks.filter(m => !m.isPublished).length;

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
        totalMocksInCatalog: publishedMocksCount,
        pendingMocksCount,
        publishedMocksCount,
        totalMocksAllStates: allMocks.length,
        totalAttemptsCompleted: totalAttempts,
        attemptsToday
      },
      system: {
        databaseEngine: mongoose.connection.host?.includes('mongodb.net') ? 'MongoDB Atlas Cluster' : 'MongoDB (Local 27017)',
        databaseName: 'Primary Store',
        status: 'Operational',
        timestamp: new Date().toISOString()
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to generate admin statistics', err);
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
    return sendServerError(res, 'Failed to retrieve users', err);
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
    return sendServerError(res, 'Failed to retrieve user details', err);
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
    return sendServerError(res, 'Failed to update user profile', err);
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
    return sendServerError(res, 'Failed to export CSV file', err);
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

    const { exam, examGroup, category, paperType, subject, questionsPerTest, durationMinutes, correctMarks, negativeMarks } = req.body || {};
    const resolvedExam = String(exam || examGroup || '').trim().slice(0, 60);
    const parseOptions = {
      ...(resolvedExam ? { exam: resolvedExam } : {}),
      category: category && category.trim() ? category.trim() : '',
      paperType: paperType || 'FULL',
      subject: subject && subject.trim() ? subject.trim() : '',
      questionsPerTest: parseInt(questionsPerTest, 10) || 20,
      durationMinutes: parseInt(durationMinutes, 10) || 20,
      correctMarks: Number(correctMarks) || 1,
      negativeMarks: negativeMarks !== undefined ? Number(negativeMarks) : 0.25
    };

    const fileHash = computeContentHash(req.file.buffer);
    const parsed = await parseMockPdf(req.file.buffer, req.file.originalname, parseOptions);
    parsed.fileHash = fileHash;

    if (parsed.isMultiShift) {
      const { allFullMocks, allSectionalMocks, totalMocksCount } = buildMockModelsForMultiShift(parsed, { fileHash, ...parseOptions });
      return res.json({
        success: true,
        filename: req.file.originalname,
        fileHash,
        isMultiShift: true,
        parsed,
        totalShifts: parsed.totalShifts,
        shifts: (parsed.shifts || []).map(s => ({
          examName: s.examName,
          category: s.category,
          examDate: s.examDate,
          shift: s.shift,
          totalQuestions: s.totalQuestions,
          sections: s.sections
        })),
        preview: {
          paperType: 'PYP_MULTI_SHIFT',
          targetCategory: parseOptions.category || parsed.examName,
          totalQuestions: parsed.totalQuestions,
          generatedFullMocksCount: allFullMocks.length,
          generatedSectionalMocksCount: allSectionalMocks.length,
          generatedMocksCount: totalMocksCount
        },
        stagedMocks: {
          fullMocks: allFullMocks,
          sectionalMocks: allSectionalMocks
        }
      });
    }

    // Check redundancy against existing mocks
    const { fullMock, sectionalMocks } = buildMockModels(parsed, { fileHash, ...parseOptions });
    const targetMockToCheck = fullMock || (sectionalMocks && sectionalMocks[0]) || null;
    const redundancy = targetMockToCheck
      ? await db.checkMockRedundancy(targetMockToCheck)
      : { isDuplicate: false };

    return res.json({
      success: true,
      filename: req.file.originalname,
      fileHash,
      isMultiShift: false,
      redundancy,
      parsed,
      preview: {
        paperType: parseOptions.paperType,
        targetCategory: parseOptions.category || parsed.examName,
        totalQuestions: parsed.totalQuestions,
        generatedMocksCount: fullMock ? (1 + sectionalMocks.length) : sectionalMocks.length,
        isSectionalDrill: !fullMock
      },
      stagedMocks: {
        fullMocks: fullMock ? [fullMock] : [],
        sectionalMocks: sectionalMocks || []
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to parse mock test file', err);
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
    return sendServerError(res, 'Failed to fetch and parse DigiALM URL', err);
  }
};

/**
 * Forces every newly ingested / generated mock into Admin Security Verification
 * before it can become visible in user categories.
 */
function buildPendingMockPayload(mockObj, sourceType = 'PDF_INGEST', extra = {}) {
  return {
    ...mockObj,
    ...extra,
    status: 'PENDING_REVIEW',
    isPublished: false,
    isLive: false,
    verifiedAt: null,
    verifiedBy: null,
    sourceType: mockObj.sourceType || sourceType
  };
}

/**
 * Re-numbers remaining questions sequentially & recomputes sections, totals, and signatures.
 */
function recomputeMockIntegrity(mock, rawQuestions = []) {
  const sectionCounters = {};
  const sectionsOrder = [];

  const normalizedQuestions = rawQuestions.map((q, idx) => {
    const secName = String(q.section || q.subject || mock.sections?.[0] || 'General').trim();
    if (!sectionCounters[secName]) {
      sectionCounters[secName] = 0;
      sectionsOrder.push(secName);
    }
    sectionCounters[secName] += 1;

    return {
      ...q,
      id: q.id || `q_${mock.id}_${idx + 1}`,
      section: secName,
      questionNumber: idx + 1,
      localQuestionNumber: sectionCounters[secName]
    };
  });

  const correctMarks = Number(mock.markingScheme?.correct) || 1;
  const totalQuestions = normalizedQuestions.length;
  const totalMarks = Number((totalQuestions * correctMarks).toFixed(2));

  return {
    questions: normalizedQuestions,
    sections: sectionsOrder,
    totalQuestions,
    totalMarks,
    questionSignatures: extractQuestionSignatures(normalizedQuestions)
  };
}

/**
 * Save Full + Sectional Mocks generated from PDF into Pending Verification queue.
 * Enforces anti-redundancy and keeps mocks hidden from candidates until Admin approval.
 */
export const publishMocksFromPdf = async (req, res) => {
  try {
    const { parsedData, overrides = {}, stagedMocks } = req.body;

    if (stagedMocks && (stagedMocks.fullMocks?.length > 0 || stagedMocks.sectionalMocks?.length > 0)) {
      const fullMocks = stagedMocks.fullMocks || [];
      const sectionalMocks = stagedMocks.sectionalMocks || [];
      const createdMocks = [];

      for (const m of fullMocks) {
        const saved = await db.saveMock(buildPendingMockPayload(m, 'PYP_PDF'));
        createdMocks.push(saved);
      }
      for (const m of sectionalMocks) {
        const saved = await db.saveMock(buildPendingMockPayload(m, 'PYP_PDF'));
        createdMocks.push(saved);
      }

      return res.json({
        success: true,
        status: 'PENDING_REVIEW',
        message: `Created ${fullMocks.length} Full Mock(s) and ${sectionalMocks.length} Sectional Mock(s) in Pending Verification! Review questions & answers before publishing to users.`,
        totalCreated: createdMocks.length,
        totalPublished: createdMocks.length,
        fullMocksCount: fullMocks.length,
        sectionalMocksCount: sectionalMocks.length
      });
    }

    if (!parsedData || (!parsedData.questions && !parsedData.shifts)) {
      return res.status(400).json({ error: 'Parsed mock data with questions or shifts is required.' });
    }

    const { fullMock, sectionalMocks } = buildMockModels(parsedData, overrides);

    // 1. Redundancy Protection Check
    if (!overrides.allowOverwrite) {
      const targetToCheck = fullMock || (sectionalMocks && sectionalMocks[0]) || null;
      if (targetToCheck) {
        const redundancy = await db.checkMockRedundancy(targetToCheck);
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
    }

    // 2. Save Full Mock if present (in PENDING_REVIEW state)
    if (fullMock) {
      await db.saveMock(buildPendingMockPayload(fullMock, 'PYP_PDF'));
    }

    // 3. Save Sectional Mocks (in PENDING_REVIEW state)
    for (const secMock of sectionalMocks) {
      await db.saveMock(buildPendingMockPayload(secMock, 'PYP_PDF'));
    }

    const targetCategory = overrides.category || fullMock?.category || (sectionalMocks[0]?.category) || 'General';

    return res.json({
      success: true,
      status: 'PENDING_REVIEW',
      message: fullMock
        ? `Created 1 Full Mock (${fullMock.totalQuestions} Qs) and ${sectionalMocks.length} Sectional Mocks in Pending Verification for "${targetCategory}"! Review questions & approve to make live.`
        : `Created ${sectionalMocks.length} Sectional Mock Drill(s) in Pending Verification for "${targetCategory}"! Review questions & approve to make live.`,
      fullMock: fullMock
        ? {
            id: fullMock.id,
            title: fullMock.title,
            totalQuestions: fullMock.totalQuestions,
            durationMinutes: fullMock.durationMinutes,
            sections: fullMock.sections,
            category: fullMock.category,
            status: 'PENDING_REVIEW'
          }
        : null,
      sectionalMocks: sectionalMocks.map(s => ({
        id: s.id,
        title: s.title,
        totalQuestions: s.totalQuestions,
        durationMinutes: s.durationMinutes,
        sections: s.sections,
        category: s.category,
        status: 'PENDING_REVIEW'
      }))
    });
  } catch (err) {
    return sendServerError(res, 'Failed to create draft mock tests', err);
  }
};

/**
 * Intelligent PDF Analysis & Staging in Question Bank
 * Validates sections against exam pattern, stages questions with batchId,
 * and computes possible Full Mocks & Sectional Mocks.
 */
export const analyzeMockPdfAndQuestionBank = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'Please upload a valid answer key or question paper PDF.' });
    }

    const {
      examPatternId,
      mainCategory = 'DSSSB',
      subCategories: rawSubCategories,
      isPYQ: rawIsPYQ,
      examYear: rawExamYear,
      examDate = new Date().toLocaleDateString('en-GB'),
      shift = 'Shift 1',
      shiftTiming = '',
      targetSection = 'ALL'
    } = req.body || {};

    let subCategories = [];
    if (typeof rawSubCategories === 'string') {
      try {
        subCategories = JSON.parse(rawSubCategories);
      } catch {
        subCategories = rawSubCategories.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (Array.isArray(rawSubCategories)) {
      subCategories = rawSubCategories;
    }

    const isPYQ = rawIsPYQ === 'true' || rawIsPYQ === true;
    const examYear = parseInt(rawExamYear, 10) || (isPYQ ? 2024 : new Date().getFullYear());

    // 1. Load the target Exam Pattern
    let pattern = null;
    if (examPatternId) {
      pattern = await db.getExamPatternById(examPatternId);
    }
    if (!pattern) {
      const patterns = await db.getExamPatterns();
      pattern = patterns.find(p => p.examType?.toUpperCase() === mainCategory.toUpperCase()) || patterns[0];
    }

    if (!pattern) {
      return res.status(404).json({ error: 'Selected exam pattern could not be found.' });
    }

    // 2. Parse PDF in memory-safe manner
    const parsed = await parseMockPdf(req.file.buffer, req.file.originalname, {
      category: mainCategory,
      subject: targetSection !== 'ALL' ? targetSection : ''
    });

    if (!parsed || !parsed.questions || parsed.questions.length === 0) {
      return res.status(400).json({
        error: 'Unable to detect questions in the uploaded PDF. Please verify this is a valid competitive examination question paper or answer key.'
      });
    }

    // 3. Section Validation Check against Exam Pattern
    // Allowed subjects in the pattern
    const patternSubjects = (pattern.sections || []).map(s => s.subject.trim());
    const patternSubjectMap = new Map();
    patternSubjects.forEach(s => patternSubjectMap.set(s.toLowerCase(), s));

    const extractedQuestions = parsed.questions;
    const questionsBySubject = {};
    const unallowedSectionsFound = new Set();

    extractedQuestions.forEach(q => {
      let subject = q.subject || 'General';
      if (targetSection !== 'ALL') {
        subject = targetSection;
      }

      // Check if subject matches an allowed subject in the pattern
      const matchedCanonical = patternSubjectMap.get(subject.toLowerCase());
      if (matchedCanonical) {
        q.subject = matchedCanonical;
        questionsBySubject[matchedCanonical] = (questionsBySubject[matchedCanonical] || 0) + 1;
      } else {
        // Check if raw subject name contains any pattern keywords
        let found = false;
        for (const [lowerSub, canonical] of patternSubjectMap.entries()) {
          if (subject.toLowerCase().includes(lowerSub) || lowerSub.includes(subject.toLowerCase())) {
            q.subject = canonical;
            questionsBySubject[canonical] = (questionsBySubject[canonical] || 0) + 1;
            found = true;
            break;
          }
        }
        if (!found) {
          unallowedSectionsFound.add(subject);
        }
      }
    });

    // If PDF contains sections that do not belong to the selected exam pattern
    if (unallowedSectionsFound.size > 0) {
      const invalidList = Array.from(unallowedSectionsFound).join(', ');
      return res.status(422).json({
        error: `Wrong PDF File! The uploaded document contains section(s) ("${invalidList}") that do not belong to the selected "${pattern.name}" pattern. This upload has been blocked and purged from memory.`,
        isWrongPdf: true,
        invalidSections: Array.from(unallowedSectionsFound)
      });
    }

    // 4. Stage parsed questions in the Question Bank with a unique UUID batchId
    const batchId = `batch_${crypto.randomUUID()}`;
    const questionsToStage = extractedQuestions.map((q, idx) => ({
      id: `q_${crypto.randomUUID()}`,
      questionText: q.text || q.questionText,
      passage: q.passage || null,
      options: (q.options || []).map((opt, optIdx) => ({
        key: String.fromCharCode(65 + optIdx),
        text: typeof opt === 'string' ? opt : (opt.text || '')
      })),
      correctAnswer: q.correctAnswer || (q.options?.[q.correctOptionIndex]?.key) || 'A',
      correctOptionIndex: q.correctOptionIndex !== undefined ? q.correctOptionIndex : 0,
      answerStatus: 'confirmed',
      subject: q.subject,
      topic: q.topic || 'General',
      difficulty: 'moderate',
      examName: pattern.name,
      category: mainCategory,
      subCategories,
      batchId,
      isPYQ,
      examYear,
      marks: pattern.correctMarks || (pattern.examType === 'SSC' ? 2 : 1),
      negativeMarks: pattern.negativeMarking !== undefined ? pattern.negativeMarking : 0.25,
      source: {
        filename: req.file.originalname,
        uploadedAt: new Date()
      },
      isValidated: true,
      usedInMockIds: []
    }));

    await db.saveQuestionsToBank(questionsToStage);

    // 5. Query Question Bank to compute Mock Generation Capability
    const bankQuestions = await db.getAllBankQuestionsForPattern(mainCategory, pattern.examType);
    const availablePool = bankQuestions.filter(q => !q.usedInMockIds || q.usedInMockIds.length === 0);

    const sectionReadiness = (pattern.sections || []).map(sec => {
      const available = availablePool.filter(q => q.subject === sec.subject).length;
      const thisBatch = questionsToStage.filter(q => q.subject === sec.subject).length;
      const required = sec.questionCount;
      const possibleFull = Math.floor(available / required);
      const possibleSectional = Math.floor(available / (sec.questionCount > 25 ? 25 : sec.questionCount));

      return {
        sectionName: sec.name,
        subject: sec.subject,
        requiredPerMock: required,
        availableInBank: available,
        addedInThisBatch: thisBatch,
        possibleFullMocks: possibleFull,
        possibleSectionalMocks: possibleSectional
      };
    });

    const possibleFullMocks = sectionReadiness.length > 0
      ? Math.min(...sectionReadiness.map(s => s.possibleFullMocks))
      : 0;

    const totalSectionalMocks = sectionReadiness.reduce((acc, s) => acc + s.possibleSectionalMocks, 0);
    const isFullMockReady = possibleFullMocks > 0;
    const questionsNeededForFull = possibleFullMocks * pattern.totalQuestions;
    const leftoverQuestionsCount = Math.max(0, availablePool.length - questionsNeededForFull);

    return res.json({
      success: true,
      batchId,
      filename: req.file.originalname,
      pattern: {
        id: pattern.id,
        name: pattern.name,
        examType: pattern.examType,
        totalQuestions: pattern.totalQuestions,
        durationMinutes: pattern.durationMinutes,
        timerType: pattern.timerType,
        correctMarks: pattern.correctMarks,
        negativeMarking: pattern.negativeMarking,
        rules: pattern.rules
      },
      mainCategory,
      subCategories,
      isPYQ,
      examYear,
      examDate,
      shift,
      shiftTiming,
      totalQuestionsExtracted: extractedQuestions.length,
      sectionsAnalysis: sectionReadiness,
      mockCapability: {
        isFullMockReady,
        possibleFullMocks,
        possibleSectionalMocks: totalSectionalMocks,
        leftoverQuestionsCount,
        note: isFullMockReady
          ? `Ready to generate ${possibleFullMocks} Full CBT Mock(s) and ${totalSectionalMocks} Sectional Mock(s)!`
          : `Questions successfully staged in Question Bank! Cannot create Full Mock yet because some sections have deficits. These questions are held under "${mainCategory}" and will combine with future uploads.`
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to analyze question paper', err);
  }
};

/**
 * Confirm and generate mocks upon Admin approval
 * Deletes used questions from Question Bank, retaining unused/held questions
 */
export const confirmMockGeneration = async (req, res) => {
  try {
    const {
      batchId,
      patternId,
      mainCategory,
      subCategories = [],
      isPYQ = false,
      examYear,
      examDate,
      shift = 'Shift 1',
      shiftTiming = '',
      generateFull = true,
      generateSectional = true
    } = req.body;

    const pattern = await db.getExamPatternById(patternId);
    if (!pattern) {
      return res.status(404).json({ error: 'Exam pattern not found.' });
    }

    const bankQuestions = await db.getAllBankQuestionsForPattern(mainCategory, pattern.examType);
    const availablePool = bankQuestions.filter(q => !q.usedInMockIds || q.usedInMockIds.length === 0);

    const generatedMocks = [];
    const usedQuestionIds = new Set();

    // 1. Calculate possible full mocks
    if (generateFull) {
      const sectionCounts = (pattern.sections || []).map(sec => {
        const count = availablePool.filter(q => q.subject === sec.subject).length;
        return Math.floor(count / sec.questionCount);
      });
      const possibleFull = sectionCounts.length > 0 ? Math.min(...sectionCounts) : 0;

      if (possibleFull > 0) {
        const fullResult = generateTestsFromBank({
          pattern,
          questionBank: availablePool,
          category: subCategories[0] || mainCategory,
          subCategories,
          examName: pattern.name,
          count: possibleFull,
          testType: 'FULL',
          shift,
          shiftTiming,
          examDate: examDate || new Date().toLocaleDateString('en-GB'),
          isPYQ,
          examYear
        });

        for (const m of fullResult.mocks) {
          const saved = await db.saveMock(buildPendingMockPayload(m, 'PRACTICE_BANK', { batchId: batchId || null }));
          generatedMocks.push(saved);
        }
        fullResult.updatedQuestionIds.forEach(id => usedQuestionIds.add(id));
      }
    }

    // 2. Generate Sectional Mocks for sections that have sufficient remaining questions
    if (generateSectional) {
      const remainingPool = availablePool.filter(q => !usedQuestionIds.has(q.id));

      for (const sec of pattern.sections || []) {
        const secPool = remainingPool.filter(q => q.subject === sec.subject);
        const reqCount = Math.max(1, Number(pattern.sectionalPattern?.questionsPerTest || sec.questionCount || 25));
        const possibleSec = Math.floor(secPool.length / reqCount);

        if (possibleSec > 0) {
          const secResult = generateTestsFromBank({
            pattern,
            questionBank: secPool,
            category: subCategories[0] || mainCategory,
            subCategories,
            examName: pattern.name,
            count: possibleSec,
            testType: 'SECTIONAL',
            subject: sec.subject,
            shift,
            shiftTiming,
            examDate: examDate || new Date().toLocaleDateString('en-GB'),
            isPYQ,
            examYear
          });

          for (const m of secResult.mocks) {
            const saved = await db.saveMock(buildPendingMockPayload(m, 'PRACTICE_BANK', { batchId: batchId || null }));
            generatedMocks.push(saved);
          }
          secResult.updatedQuestionIds.forEach(id => usedQuestionIds.add(id));
        }
      }
    }

    // 3. Delete used questions from Question Bank, retaining only unused ones
    if (usedQuestionIds.size > 0) {
      await db.deleteUsedQuestionsFromBank(Array.from(usedQuestionIds));
    }

    return res.json({
      success: true,
      status: 'PENDING_REVIEW',
      message: `Generated ${generatedMocks.length} mock test(s) into Pending Verification! Please inspect questions & answers and approve before publishing to users.`,
      generatedMocksCount: generatedMocks.length,
      fullMocksCount: generatedMocks.filter(m => m.mockType === 'FULL').length,
      sectionalMocksCount: generatedMocks.filter(m => m.mockType === 'SECTIONAL').length,
      mocks: generatedMocks.map(m => ({
        id: m.id,
        title: m.title,
        category: m.category,
        totalQuestions: m.totalQuestions,
        durationMinutes: m.durationMinutes,
        mockType: m.mockType,
        status: 'PENDING_REVIEW'
      }))
    });
  } catch (err) {
    return sendServerError(res, 'Failed to generate mocks', err);
  }
};

/**
 * Discard a staged batch from Question Bank on Admin cancel/denial
 */
export const discardMockBatch = async (req, res) => {
  try {
    const { batchId } = req.body;
    if (!batchId) {
      return res.status(400).json({ error: 'Batch ID is required to discard questions.' });
    }

    const result = await db.deleteQuestionsByBatchId(batchId);
    return res.json({
      success: true,
      message: `Uploaded PDF questions discarded. Purged ${result.deletedCount} question(s) from Question Bank.`,
      deletedCount: result.deletedCount
    });
  } catch (err) {
    return sendServerError(res, 'Failed to discard batch', err);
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
    return sendServerError(res, 'Failed to delete mock test', err);
  }
};

/**
 * Clear All Mock Tests (supports optional scope: ALL | PENDING_REVIEW | PUBLISHED)
 */
export const clearAllMocks = async (req, res) => {
  try {
    const scope = req.query?.scope || req.body?.scope || 'ALL';
    const result = await db.deleteAllMocks(scope);
    const label = scope === 'PENDING_REVIEW' ? 'pending review' : scope === 'PUBLISHED' ? 'published' : 'all';
    return res.json({
      success: true,
      deletedCount: result.deletedCount,
      message: `Cleared ${result.deletedCount} ${label} mock test(s) from database.`
    });
  } catch (err) {
    return sendServerError(res, 'Failed to clear mock tests', err);
  }
};

/**
 * GET /api/admin/mocks
 * Lists ALL mocks (Pending Verification & Published Live) with flagged-question counts
 */
export const getAdminMocks = async (req, res) => {
  try {
    const { status = 'ALL', category = 'ALL', type = 'ALL', search = '' } = req.query || {};
    const result = await db.getAdminMocksSummary({ status, category, type, search });
    return res.json({ success: true, ...result });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch admin mock catalog', err);
  }
};

/**
 * GET /api/admin/mocks/:id/review
 * Fetches full mock details and every single question with quality diagnostics for Admin Verification
 */
export const getMockForReview = async (req, res) => {
  try {
    const { id } = req.params;
    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const questions = await db.getQuestionsByMockId(mock.id);
    const enrichedQuestions = questions.map((q, idx) => ({
      ...q,
      id: q.id || `q_${mock.id}_${idx + 1}`,
      questionNumber: q.questionNumber || idx + 1,
      qualityFlags: db.evaluateQuestionFlags(q)
    }));

    return res.json({
      success: true,
      mock: {
        ...mock,
        questions: enrichedQuestions,
        totalQuestions: enrichedQuestions.length,
        flaggedCount: enrichedQuestions.filter(q => q.qualityFlags.length > 0).length
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to load mock test for review', err);
  }
};

/**
 * PATCH /api/admin/mocks/:id
 * Updates mock test metadata (title, target exam category, targetCategories, duration, shift, marking)
 */
export const updateMockMetadata = async (req, res) => {
  try {
    const { id } = req.params;
    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const allowedFields = [
      'title',
      'category',
      'targetCategories',
      'exam',
      'examYear',
      'examDate',
      'shift',
      'shiftTiming',
      'durationMinutes',
      'markingScheme',
      'isPYQ',
      'description',
      'rules'
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.category && !updates.exam) {
      updates.exam = deriveExamGroup(updates.category);
    }

    if (updates.markingScheme?.correct !== undefined) {
      const qCount = mock.totalQuestions || (mock.questions?.length || 0);
      updates.totalMarks = Number((qCount * Number(updates.markingScheme.correct)).toFixed(2));
    }

    const updated = await db.updateMock(mock.id, updates);
    return res.json({
      success: true,
      message: 'Mock test details updated successfully.',
      mock: updated
    });
  } catch (err) {
    return sendServerError(res, 'Failed to update mock test details', err);
  }
};

/**
 * PATCH /api/admin/mocks/:id/questions/:questionId
 * Edits a single question inside a mock test (statement, Hindi text, options, correct answer, explanation, section)
 */
export const updateQuestionInMock = async (req, res) => {
  try {
    const { id, questionId } = req.params;
    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const currentQuestions = await db.getQuestionsByMockId(mock.id);
    const targetIdx = currentQuestions.findIndex(
      (q, idx) => String(q.id || `q_${mock.id}_${idx + 1}`) === String(questionId)
    );

    if (targetIdx === -1) {
      return res.status(404).json({ error: 'Question not found inside this mock test.' });
    }

    const existing = currentQuestions[targetIdx];
    const body = req.body || {};

    const nextEnText = body.enText !== undefined ? body.enText : (body.text !== undefined ? body.text : (existing.en?.text || existing.text || ''));
    const nextHiText = body.hiText !== undefined ? body.hiText : (existing.hi?.text || nextEnText);

    const rawEnOpts = Array.isArray(body.enOptions)
      ? body.enOptions
      : Array.isArray(body.options)
      ? body.options
      : (existing.en?.options || existing.options || []);
    const nextEnOptions = [0, 1, 2, 3].map(i => String(rawEnOpts[i] ?? '').trim());

    const rawHiOpts = Array.isArray(body.hiOptions)
      ? body.hiOptions
      : (existing.hi?.options && existing.hi.options.length === 4 && body.enOptions === undefined && body.options === undefined
          ? existing.hi.options
          : nextEnOptions);
    const nextHiOptions = [0, 1, 2, 3].map(i => String(rawHiOpts[i] ?? nextEnOptions[i] ?? '').trim());

    let nextCorrectIdx = existing.correctOptionIndex !== undefined ? Number(existing.correctOptionIndex) : 0;
    if (body.correctOptionIndex !== undefined) {
      const parsedIdx = Number(body.correctOptionIndex);
      if (!Number.isNaN(parsedIdx) && parsedIdx >= 0 && parsedIdx <= 3) {
        nextCorrectIdx = parsedIdx;
      }
    }

    const nextEnExp = body.enExplanation !== undefined
      ? body.enExplanation
      : (body.explanation !== undefined ? body.explanation : (existing.en?.explanation || existing.explanation || ''));
    const nextHiExp = body.hiExplanation !== undefined
      ? body.hiExplanation
      : (existing.hi?.explanation || nextEnExp);

    const nextSection = body.section !== undefined ? String(body.section).trim() : (existing.section || existing.subject || 'General');
    const nextSubject = body.subject !== undefined ? String(body.subject).trim() : (existing.subject || nextSection);
    const nextPassage = body.passage !== undefined ? body.passage : (existing.passage || null);

    const updatedQuestion = {
      ...existing,
      id: existing.id || questionId,
      section: nextSection,
      subject: nextSubject,
      passage: nextPassage,
      text: nextEnText,
      options: nextEnOptions,
      correctOptionIndex: nextCorrectIdx,
      correctOptionText: nextEnOptions[nextCorrectIdx] || nextEnOptions[0],
      correctAnswer: String.fromCharCode(65 + nextCorrectIdx),
      explanation: nextEnExp,
      marks: body.marks !== undefined ? Number(body.marks) : (existing.marks || Number(mock.markingScheme?.correct) || 1),
      negativeMarks: body.negativeMarks !== undefined ? Number(body.negativeMarks) : (existing.negativeMarks ?? Math.abs(Number(mock.markingScheme?.incorrect) || 0.25)),
      en: {
        ...(existing.en || {}),
        text: nextEnText,
        passage: nextPassage,
        options: nextEnOptions,
        explanation: nextEnExp
      },
      hi: {
        ...(existing.hi || {}),
        text: nextHiText,
        passage: nextPassage,
        options: nextHiOptions,
        explanation: nextHiExp
      }
    };

    const nextQuestions = [...currentQuestions];
    nextQuestions[targetIdx] = updatedQuestion;

    const integrity = recomputeMockIntegrity(mock, nextQuestions);
    await db.updateMock(mock.id, integrity);

    const savedQuestion = integrity.questions[targetIdx];
    return res.json({
      success: true,
      message: `Question #${savedQuestion.questionNumber} updated successfully.`,
      question: {
        ...savedQuestion,
        qualityFlags: db.evaluateQuestionFlags(savedQuestion)
      },
      mockSummary: {
        totalQuestions: integrity.totalQuestions,
        totalMarks: integrity.totalMarks,
        sections: integrity.sections,
        flaggedCount: integrity.questions.filter(q => db.evaluateQuestionFlags(q).length > 0).length
      }
    });
  } catch (err) {
    return sendServerError(res, 'Failed to update question in mock test', err);
  }
};

/**
 * DELETE /api/admin/mocks/:id/questions/:questionId
 * Deletes a faulty question from a mock test and recalculates numbering, sections, and marks
 */
export const deleteQuestionFromMock = async (req, res) => {
  try {
    const { id, questionId } = req.params;
    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const currentQuestions = await db.getQuestionsByMockId(mock.id);
    const filtered = currentQuestions.filter(
      (q, idx) => String(q.id || `q_${mock.id}_${idx + 1}`) !== String(questionId)
    );

    if (filtered.length === currentQuestions.length) {
      return res.status(404).json({ error: 'Question not found inside this mock test.' });
    }

    if (filtered.length === 0) {
      return res.status(400).json({
        error: 'Cannot remove the last remaining question. Delete the complete mock test instead.'
      });
    }

    const integrity = recomputeMockIntegrity(mock, filtered);
    await db.updateMock(mock.id, integrity);

    const enrichedQuestions = integrity.questions.map(q => ({
      ...q,
      qualityFlags: db.evaluateQuestionFlags(q)
    }));

    return res.json({
      success: true,
      message: `Question removed. Mock test now has ${integrity.totalQuestions} question(s).`,
      mockSummary: {
        totalQuestions: integrity.totalQuestions,
        totalMarks: integrity.totalMarks,
        sections: integrity.sections,
        flaggedCount: enrichedQuestions.filter(q => q.qualityFlags.length > 0).length
      },
      questions: enrichedQuestions
    });
  } catch (err) {
    return sendServerError(res, 'Failed to remove question from mock test', err);
  }
};

/**
 * POST /api/admin/mocks/:id/approve
 * Approves & publishes a verified mock test into its target exam category
 */
export const approveAndPublishMock = async (req, res) => {
  try {
    const { id } = req.params;
    const mock = await db.getMockById(id);
    if (!mock) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    const questions = await db.getQuestionsByMockId(mock.id);
    if (!questions || questions.length === 0) {
      return res.status(400).json({ error: 'Cannot approve a mock test that has 0 questions.' });
    }

    const { category, targetCategories, title } = req.body || {};
    const preUpdates = {};
    if (title && title.trim()) preUpdates.title = title.trim();
    if (category && category.trim()) {
      preUpdates.category = category.trim();
      preUpdates.exam = deriveExamGroup(category.trim());
    }
    if (Array.isArray(targetCategories) && targetCategories.length > 0) {
      preUpdates.targetCategories = targetCategories;
    }

    if (Object.keys(preUpdates).length > 0) {
      await db.updateMock(mock.id, preUpdates);
    }

    const adminIdentity = req.user?.email || req.user?.name || 'Admin';
    const approved = await db.approveMock(mock.id, adminIdentity);

    return res.json({
      success: true,
      message: `Verified & published "${approved.title}" to "${approved.category}"!`,
      mock: approved
    });
  } catch (err) {
    return sendServerError(res, 'Failed to approve & publish mock test', err);
  }
};

/**
 * POST /api/admin/mocks/approve-bulk
 * Approves & publishes multiple pending mock tests at once after verification
 */
export const approveBulkMocks = async (req, res) => {
  try {
    const { mockIds = [], approveAllPending = false } = req.body || {};
    if (!approveAllPending && (!Array.isArray(mockIds) || mockIds.length === 0)) {
      return res.status(400).json({ error: 'Select mock tests to approve or specify approveAllPending.' });
    }

    const adminIdentity = req.user?.email || req.user?.name || 'Admin';
    const result = await db.approveBulkMocks({ mockIds, approveAllPending }, adminIdentity);

    return res.json({
      success: true,
      approvedCount: result.modifiedCount,
      message: `Approved & published ${result.modifiedCount} mock test(s) into their respective exam categories!`
    });
  } catch (err) {
    return sendServerError(res, 'Failed to approve selected mock tests', err);
  }
};

/**
 * POST /api/admin/mocks/:id/unpublish
 * Moves a live mock test back to Pending Verification if issues are spotted
 */
export const unpublishMock = async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await db.unpublishMock(id);
    if (!updated) {
      return res.status(404).json({ error: 'Mock test not found' });
    }

    return res.json({
      success: true,
      message: `"${updated.title}" moved back to Pending Verification and hidden from users.`,
      mock: updated
    });
  } catch (err) {
    return sendServerError(res, 'Failed to unpublish mock test', err);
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
    return sendServerError(res, 'Failed to fetch question bank', err);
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
    return sendServerError(res, 'Failed to ingest questions into Question Bank', err);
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
    return sendServerError(res, 'Failed to update question', err);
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
    return sendServerError(res, 'Failed to delete question', err);
  }
};

function toSafeNumber(val, fallback, min = 0) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < min) return fallback;
  return n;
}

function normalizeExamPatternPayload(body = {}, existing = null) {
  const name = String(body.name ?? existing?.name ?? '').trim();
  const examType = String(body.examType ?? existing?.examType ?? '').trim().toUpperCase();

  if (!name) throw new Error('Pattern name is required.');
  if (!examType) throw new Error('Exam type / code is required.');

  const rawTargetCats = Array.isArray(body.targetCategories)
    ? body.targetCategories
    : typeof body.targetCategories === 'string'
    ? body.targetCategories.split(',')
    : existing?.targetCategories || [];

  const targetCategories = Array.from(
    new Set(rawTargetCats.map(c => String(c || '').trim()).filter(Boolean))
  );

  const rawSections = Array.isArray(body.sections) ? body.sections : existing?.sections || [];
  const sections = rawSections
    .map((sec) => {
      const secName = String(sec?.name || sec?.subject || '').trim();
      const secSubj = String(sec?.subject || sec?.name || '').trim();
      const qCount = Math.round(toSafeNumber(sec?.questionCount, 0, 0));
      if (!secName || qCount < 1) return null;
      return {
        name: secName,
        subject: secSubj,
        questionCount: qCount,
        durationMinutes: Math.round(toSafeNumber(sec?.durationMinutes, 0, 0)),
        subsections: Math.max(1, Math.round(toSafeNumber(sec?.subsections, 1, 1)))
      };
    })
    .filter(Boolean);

  if (sections.length === 0) {
    throw new Error('At least one section with at least 1 question is required.');
  }

  const timerType = body.timerType === 'SECTIONAL' ? 'SECTIONAL' : body.timerType === 'COLLECTIVE' ? 'COLLECTIVE' : (existing?.timerType || 'COLLECTIVE');
  const isSectionalTimer = timerType === 'SECTIONAL' || Boolean(body.rules?.sectionalTimer);
  const fullDurationMinutes = Math.max(1, Math.round(toSafeNumber(body.durationMinutes, existing?.durationMinutes ?? 120, 1)));
  const sumQuestions = sections.reduce((acc, s) => acc + s.questionCount, 0);
  const correctMarks = toSafeNumber(body.correctMarks, existing?.correctMarks ?? 1, 0.01);
  const negativeMarking = Math.abs(toSafeNumber(body.negativeMarking, existing?.negativeMarking ?? 0.25, 0));
  const totalQuestions = Math.max(1, sumQuestions);
  const totalMarks = Number((totalQuestions * correctMarks).toFixed(2));
  const subsectionsPerSubject = Math.max(
    1,
    Math.round(toSafeNumber(body.rules?.subsectionsPerSubject, existing?.rules?.subsectionsPerSubject ?? 1, 1))
  );
  const sectionalDurationMinutes = isSectionalTimer
    ? Math.max(
        1,
        Math.round(
          toSafeNumber(
            body.rules?.sectionalDurationMinutes,
            sections[0]?.durationMinutes || Math.round(fullDurationMinutes / sections.length),
            1
          )
        )
      )
    : 0;

  const rawSecPat = body.sectionalPattern || existing?.sectionalPattern || {};
  const secTimerType =
    rawSecPat.timerType === 'SECTIONAL'
      ? 'SECTIONAL'
      : rawSecPat.timerType === 'COLLECTIVE'
      ? 'COLLECTIVE'
      : isSectionalTimer
      ? 'SECTIONAL'
      : 'COLLECTIVE';
  const secDuration = Math.max(
    1,
    Math.round(
      toSafeNumber(
        rawSecPat.durationMinutes,
        isSectionalTimer ? sectionalDurationMinutes : Math.round(fullDurationMinutes / sections.length),
        1
      )
    )
  );
  const secQuestionsPerTest = Math.max(
    1,
    Math.round(toSafeNumber(rawSecPat.questionsPerTest, sections[0]?.questionCount || 25, 1))
  );
  const secSubsections = Math.max(
    1,
    Math.round(toSafeNumber(rawSecPat.subsections, subsectionsPerSubject, 1))
  );
  const secCorrectMarks = toSafeNumber(rawSecPat.correctMarks, correctMarks, 0.01);
  const secNegativeMarking = Math.abs(toSafeNumber(rawSecPat.negativeMarking, negativeMarking, 0));
  const secNoSwitch =
    rawSecPat.noSectionSwitch !== undefined
      ? Boolean(rawSecPat.noSectionSwitch)
      : body.rules?.noSectionSwitch !== false;

  return {
    id: existing?.id || (body.id ? String(body.id).trim() : undefined),
    name,
    examType,
    targetCategories,
    timerType,
    durationMinutes: fullDurationMinutes,
    totalQuestions,
    totalMarks,
    correctMarks,
    negativeMarking,
    rules: {
      noSectionSwitch: body.rules?.noSectionSwitch !== undefined ? Boolean(body.rules.noSectionSwitch) : true,
      sectionalTimer: isSectionalTimer,
      sectionalDurationMinutes,
      subsectionsPerSubject
    },
    sectionalPattern: {
      timerType: secTimerType,
      durationMinutes: secDuration,
      questionsPerTest: secQuestionsPerTest,
      subsections: secSubsections,
      correctMarks: secCorrectMarks,
      negativeMarking: secNegativeMarking,
      noSectionSwitch: secNoSwitch
    },
    sections,
    isDefault: existing ? Boolean(existing.isDefault) : Boolean(body.isDefault)
  };
}

/**
 * 5. GET /api/admin/exam-patterns (and public GET /api/exam-patterns)
 * Fetch all available exam patterns
 */
export const getExamPatterns = async (req, res) => {
  try {
    const patterns = await db.getExamPatterns();
    return res.json({ success: true, patterns });
  } catch (err) {
    return sendServerError(res, 'Failed to fetch exam patterns', err);
  }
};

/**
 * 6. POST /api/admin/exam-patterns
 * Create or update an exam pattern (with both Full + Sectional settings)
 */
export const saveExamPattern = async (req, res) => {
  try {
    const existing = req.body?.id ? await db.getExamPatternById(req.body.id) : null;
    const normalized = normalizeExamPatternPayload(req.body, existing);
    const pattern = await db.saveExamPattern(normalized);

    let syncedMocksCount = 0;
    if (req.body?.syncExistingMocks) {
      syncedMocksCount = await db.syncMocksWithPattern(pattern, existing);
    }

    return res.status(existing ? 200 : 201).json({
      success: true,
      pattern,
      syncedMocksCount
    });
  } catch (err) {
    if (/required|At least one section/i.test(err?.message || '')) {
      return res.status(400).json({ error: err.message, referenceId: req.id });
    }
    return sendServerError(res, 'Failed to save exam pattern', err);
  }
};

/**
 * 6b. PATCH / PUT /api/admin/exam-patterns/:id
 * Update an existing exam pattern and optionally sync matching mocks
 */
export const updateExamPattern = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await db.getExamPatternById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Exam pattern not found.' });
    }

    const normalized = normalizeExamPatternPayload({ ...req.body, id: existing.id }, existing);
    const pattern = await db.saveExamPattern(normalized);

    let syncedMocksCount = 0;
    if (req.body?.syncExistingMocks) {
      syncedMocksCount = await db.syncMocksWithPattern(pattern, existing);
    }

    return res.json({
      success: true,
      pattern,
      syncedMocksCount
    });
  } catch (err) {
    if (/required|At least one section/i.test(err?.message || '')) {
      return res.status(400).json({ error: err.message, referenceId: req.id });
    }
    return sendServerError(res, 'Failed to update exam pattern', err);
  }
};

/**
 * 6c. DELETE /api/admin/exam-patterns/:id
 * Delete a particular exam pattern
 */
export const deleteExamPattern = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await db.getExamPatternById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Exam pattern not found.' });
    }

    await db.deleteExamPattern(existing.id);
    return res.json({
      success: true,
      deletedId: existing.id,
      message: `Exam pattern "${existing.name}" deleted.`
    });
  } catch (err) {
    return sendServerError(res, 'Failed to delete exam pattern', err);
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
    return sendServerError(res, 'Failed to check test generation readiness', err);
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

    // Save generated mocks into Pending Verification (not public until Admin approves)
    for (const m of generated.mocks) {
      await db.saveMock(buildPendingMockPayload(m, 'QUESTION_BANK'));
      await db.tagQuestionsUsedInMock(generated.updatedQuestionIds, m.id);
    }

    return res.json({
      success: true,
      status: 'PENDING_REVIEW',
      message: `Generated ${generated.mocks.length} ${testType === 'FULL' ? 'Full Mock Test(s)' : 'Sectional Drill(s)'} in Pending Verification! Review questions and approve to publish.`,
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
    if (/Insufficient questions|invalid|required/i.test(err?.message || '')) {
      return res.status(400).json({ error: err.message, referenceId: req.id });
    }
    return sendServerError(res, 'Failed to generate tests from question bank', err);
  }
};

/**
 * Clear All Data from Question Bank (as requested by Admin)
 */
export const clearEntireQuestionBank = async (req, res) => {
  try {
    const { category } = req.body || {};
    const result = await db.clearQuestionBank(category);
    return res.json({
      success: true,
      message: `Question Bank cleared successfully. Deleted ${result.deletedCount} question(s).`,
      deletedCount: result.deletedCount
    });
  } catch (err) {
    return sendServerError(res, 'Failed to clear Question Bank', err);
  }
};
