import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isMongoConnected } from '../config/db.js';
import { maskEmail, redactSensitiveText } from '../config/security.js';
import { UserModel } from './User.model.js';
import { PendingRegistrationModel } from './PendingRegistration.model.js';
import { AttemptModel } from './Attempt.model.js';
import { MockModel } from './Mock.model.js';
import { ReviewModel, StoryModel, SubmissionModel } from './Extra.models.js';
import { QuestionModel } from './Question.model.js';
import { ExamPatternModel } from './ExamPattern.model.js';
import { normalizeMobile } from '../utils/validators.js';
import { findRedundantMock, normalizeCanonicalUrl, extractQuestionSignatures } from '../utils/deduplication.js';

const stripMongoMeta = (doc) => {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return { ...rest, id: doc.id || String(_id) };
};

export const DEFAULT_EXAM_PATTERNS = [
  {
    id: 'pattern_dsssb_standard',
    name: 'DSSSB Combined Examination (200 Questions - 2 Hours)',
    examType: 'DSSSB',
    targetCategories: [
      'Assistant Section Officer (ASO)',
      'DASS Grade II / IV (LDC / Jr. Assistant)',
      'Patwari / Head Clerk',
      'TGT (Trained Graduate Teacher)',
      'PGT (Post Graduate Teacher)',
      'PRT / Nursery Teacher (Primary)',
      'Warder / Matron (Prisons)',
      'Multi Tasking Staff (MTS)',
      'Special Education Teacher',
      'Welfare Officer / Probation Officer'
    ],
    timerType: 'COLLECTIVE',
    durationMinutes: 120,
    totalQuestions: 200,
    totalMarks: 200,
    correctMarks: 1,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      sectionalDurationMinutes: 0,
      subsectionsPerSubject: 2
    },
    sectionalPattern: {
      timerType: 'COLLECTIVE',
      durationMinutes: 24,
      questionsPerTest: 40,
      subsections: 2,
      correctMarks: 1,
      negativeMarking: 0.25,
      noSectionSwitch: true
    },
    sections: [
      { name: 'General Awareness', subject: 'General Awareness', questionCount: 40, durationMinutes: 0, subsections: 2 },
      { name: 'General Intelligence and Reasoning Ability', subject: 'General Intelligence and Reasoning Ability', questionCount: 40, durationMinutes: 0, subsections: 2 },
      { name: 'Arithmetical and Numerical Ability', subject: 'Arithmetical and Numerical Ability', questionCount: 40, durationMinutes: 0, subsections: 2 },
      { name: 'Test of English Language and Comprehension', subject: 'English Language and Comprehension', questionCount: 40, durationMinutes: 0, subsections: 2 },
      { name: 'Test of Hindi Language and Comprehension', subject: 'Hindi Language and Comprehension', questionCount: 40, durationMinutes: 0, subsections: 2 }
    ],
    isDefault: true
  },
  {
    id: 'pattern_ssc_standard',
    name: 'SSC Tier-1 Combined Examination (100 Questions - 1 Hour)',
    examType: 'SSC',
    targetCategories: [
      'SSC CGL (Combined Graduate Level)',
      'SSC CHSL (10+2 Combined Higher Secondary)',
      'SSC MTS & Havaldar',
      'SSC CPO (Sub-Inspector in DP & CAPF)',
      'SSC GD Constable'
    ],
    timerType: 'SECTIONAL',
    durationMinutes: 60,
    totalQuestions: 100,
    totalMarks: 200,
    correctMarks: 2,
    negativeMarking: 0.50,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: true,
      sectionalDurationMinutes: 15,
      subsectionsPerSubject: 1
    },
    sectionalPattern: {
      timerType: 'SECTIONAL',
      durationMinutes: 15,
      questionsPerTest: 25,
      subsections: 1,
      correctMarks: 2,
      negativeMarking: 0.50,
      noSectionSwitch: true
    },
    sections: [
      { name: 'General Intelligence & Reasoning', subject: 'General Intelligence and Reasoning Ability', questionCount: 25, durationMinutes: 15, subsections: 1 },
      { name: 'Quantitative Aptitude', subject: 'Arithmetical and Numerical Ability', questionCount: 25, durationMinutes: 15, subsections: 1 },
      { name: 'General Awareness / GK', subject: 'General Awareness', questionCount: 25, durationMinutes: 15, subsections: 1 },
      { name: 'English Comprehension', subject: 'English Language and Comprehension', questionCount: 25, durationMinutes: 15, subsections: 1 }
    ],
    isDefault: false
  },
  {
    id: 'pattern_banking_standard',
    name: 'Banking Preliminary Examination (IBPS / SBI - 100 Questions - 1 Hour)',
    examType: 'BANKING',
    targetCategories: [
      'IBPS PO / Management Trainee',
      'IBPS Clerk (Clerical Cadre)',
      'SBI PO (State Bank of India)',
      'SBI Clerk (Junior Associate)'
    ],
    timerType: 'SECTIONAL',
    durationMinutes: 60,
    totalQuestions: 100,
    totalMarks: 100,
    correctMarks: 1,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: true,
      sectionalDurationMinutes: 20,
      subsectionsPerSubject: 1
    },
    sectionalPattern: {
      timerType: 'SECTIONAL',
      durationMinutes: 20,
      questionsPerTest: 35,
      subsections: 1,
      correctMarks: 1,
      negativeMarking: 0.25,
      noSectionSwitch: true
    },
    sections: [
      { name: 'Quantitative Aptitude', subject: 'Arithmetical and Numerical Ability', questionCount: 35, durationMinutes: 20, subsections: 1 },
      { name: 'Reasoning Ability', subject: 'General Intelligence and Reasoning Ability', questionCount: 35, durationMinutes: 20, subsections: 1 },
      { name: 'English Language', subject: 'English Language and Comprehension', questionCount: 30, durationMinutes: 20, subsections: 1 }
    ],
    isDefault: false
  }
];

function buildIdFilter(id) {
  if (!id) return { _id: null };
  const strId = String(id);
  const filters = [{ id: strId }];
  if (mongoose.Types.ObjectId.isValid(strId) && String(new mongoose.Types.ObjectId(strId)) === strId) {
    filters.push({ _id: strId });
  }
  return filters.length === 1 ? filters[0] : { $or: filters };
}

class MongoDataStore {
  constructor() {
    this.isSeeded = false;
  }

  /**
   * Seed initial data into MongoDB collections if empty.
   * Runs upon server startup after MongoDB connection is established.
   */
  async seedInitialData() {
    try {
      if (!isMongoConnected()) {
        console.warn('[MongoDataStore] Skipping initialization: database not connected.');
        return;
      }

      console.log('[MongoDataStore] Checking database collections for initialization...');

      // 1. Optional Admin bootstrap strictly from environment variables (never hardcoded)
      const adminCount = await UserModel.countDocuments({ role: 'admin' });
      if (adminCount === 0) {
        const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const envAdminPassword = process.env.ADMIN_PASSWORD;
        if (envAdminEmail && envAdminPassword && envAdminPassword.length >= 12) {
          const passwordHash = await bcrypt.hash(envAdminPassword, 12);
          await UserModel.findOneAndUpdate(
            { email: envAdminEmail },
            {
              $setOnInsert: {
                id: `usr_${crypto.randomUUID()}`,
                name: 'Examvory Admin',
                email: envAdminEmail,
                passwordHash,
                role: 'admin',
                targetExam: 'All Government Exams',
                avatar: 'EX',
                status: 'active',
                isEmailVerified: true,
                isMobileVerified: true
              }
            },
            { upsert: true, returnDocument: 'after' }
          );
          console.log(`[MongoDataStore] Provisioned admin account from environment for ${maskEmail(envAdminEmail)}`);
        } else {
          console.warn('[MongoDataStore] No admin user found in DB. Set ADMIN_EMAIL & ADMIN_PASSWORD or run admin provisioning.');
        }
      }

      // 2. Seed default Exam Patterns only when collection is empty (never overwrite admin edits/deletions)
      const patternCount = await ExamPatternModel.countDocuments();
      if (patternCount === 0) {
        console.log('[MongoDataStore] Seeding initial official exam patterns (DSSSB, SSC, Banking)...');
        for (const p of DEFAULT_EXAM_PATTERNS) {
          await ExamPatternModel.findOneAndUpdate(
            { id: p.id },
            { $setOnInsert: p },
            { upsert: true }
          );
        }
      }

      this.isSeeded = true;
      console.log('✅ [MongoDataStore] Database collections verified successfully.');
    } catch (err) {
      console.error('[MongoDataStore] Error during database initialization:', redactSensitiveText(err?.message || ''));
    }
  }

  // --- Pending Registrations (Pre-Verification Gate) ---
  async findPendingRegistrationByToken(token) {
    if (!token) return null;
    return await PendingRegistrationModel.findOne({ token }).lean();
  }

  async findPendingRegistrationByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    return await PendingRegistrationModel.findOne({ email: cleanEmail }).lean();
  }

  async savePendingRegistration(data) {
    const cleanEmail = data.email.trim().toLowerCase();
    const doc = await PendingRegistrationModel.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: {
          token: data.token,
          name: data.name.trim(),
          email: cleanEmail,
          mobile: normalizeMobile(data.mobile),
          passwordHash: data.passwordHash,
          targetExam: data.targetExam || 'Assistant Section Officer (ASO)',
          avatar: data.avatar || data.name.trim().split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
          registeredIp: data.registeredIp || '127.0.0.1',
          expiresAt: data.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    return doc;
  }

  async deletePendingRegistration(tokenOrEmail) {
    if (!tokenOrEmail) return;
    await PendingRegistrationModel.deleteMany({
      $or: [{ token: tokenOrEmail }, { email: tokenOrEmail.toLowerCase() }]
    });
  }

  // --- Users ---
  async findUserByEmail(email, { includePasswordHash = false } = {}) {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    const doc = await UserModel.findOne({ email: cleanEmail }).lean();
    return this.formatUserDoc(doc, { includePasswordHash });
  }

  async findUserByMobile(mobile, { includePasswordHash = false } = {}) {
    if (!mobile) return null;
    const cleanMobile = normalizeMobile(mobile);
    const doc = await UserModel.findOne({ mobile: cleanMobile }).lean();
    return this.formatUserDoc(doc, { includePasswordHash });
  }

  async findUserById(id) {
    if (!id) return null;
    const doc = await UserModel.findOne(buildIdFilter(id)).lean();
    return this.formatUserDoc(doc);
  }

  async findUserByVerificationToken(token) {
    if (!token) return null;
    const doc = await UserModel.findOne({ emailVerificationToken: token }).lean();
    return this.formatUserDoc(doc);
  }

  async createUser(userData) {
    const newUser = {
      id: userData.id || `usr_${crypto.randomUUID()}`,
      name: userData.name,
      email: userData.email.toLowerCase().trim(),
      mobile: normalizeMobile(userData.mobile) || undefined,
      passwordHash: userData.passwordHash,
      role: userData.role || 'candidate',
      targetExam: userData.targetExam || 'Assistant Section Officer (ASO)',
      avatar: userData.avatar || userData.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
      status: userData.status || 'active',
      isEmailVerified: Boolean(userData.isEmailVerified),
      isMobileVerified: Boolean(userData.isMobileVerified),
      emailVerificationToken: userData.emailVerificationToken || null,
      emailVerificationExpiresAt: userData.emailVerificationExpiresAt || null,
      lastLoginAt: userData.lastLoginAt || null,
      lastLoginIp: userData.lastLoginIp || null,
      loginCount: userData.loginCount || 0
    };

    const doc = await UserModel.create(newUser);
    return this.formatUserDoc(doc.toObject());
  }

  async updateUser(id, updates) {
    const doc = await UserModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();
    return this.formatUserDoc(doc);
  }

  async getAllUsers({ search, role, status, page = 1, limit = 50 } = {}) {
    const query = {};
    if (role && role !== 'ALL') query.role = role;
    if (status && status !== 'ALL') query.status = status;
    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { mobile: { $regex: s, $options: 'i' } }
      ];
    }
    const total = await UserModel.countDocuments(query);
    const docs = await UserModel.find(query)
      .select('-passwordHash -emailVerificationToken -emailVerificationExpiresAt -lastLoginIp -__v')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return {
      users: docs.map(d => this.formatUserDoc(d)),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  formatUserDoc(doc, { includePasswordHash = false } = {}) {
    if (!doc) return null;
    const formatted = {
      id: doc.id || String(doc._id),
      name: doc.name,
      email: doc.email,
      mobile: doc.mobile || '',
      role: doc.role || 'candidate',
      targetExam: doc.targetExam || 'All Government Exams',
      avatar: doc.avatar || 'EX',
      status: doc.status || 'active',
      isEmailVerified: Boolean(doc.isEmailVerified),
      isMobileVerified: Boolean(doc.isMobileVerified),
      lastLoginAt: doc.lastLoginAt,
      loginCount: doc.loginCount || 0,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
    if (includePasswordHash && doc.passwordHash) {
      formatted.passwordHash = doc.passwordHash;
    }
    return formatted;
  }

  // --- Attempts & Streak Engine ---
  async recordAttempt(attemptData) {
    const attempt = {
      id: attemptData.id || `att_${crypto.randomUUID()}`,
      userId: attemptData.userId || 'anonymous',
      userEmail: attemptData.userEmail || '',
      userName: attemptData.userName || 'Candidate',
      mockId: attemptData.mockId,
      mockTitle: attemptData.mockTitle || 'Mock Test',
      examCategory: attemptData.examCategory || 'Assistant Section Officer (ASO)',
      mockType: attemptData.mockType || 'FULL',
      score: Number(attemptData.score) || 0,
      maxScore: Number(attemptData.maxScore) || 200,
      accuracy: Number(attemptData.accuracy) || 0,
      percentile: Number(attemptData.percentile) || 50,
      rank: Number(attemptData.rank) || 1,
      totalCandidates: Number(attemptData.totalCandidates) || 1,
      totalQuestions: Number(attemptData.totalQuestions) || 100,
      correctAnswers: Number(attemptData.correctAnswers) || 0,
      wrongAnswers: Number(attemptData.wrongAnswers) || 0,
      unattempted: Number(attemptData.unattempted) || 0,
      timeTakenSeconds: Number(attemptData.timeTakenSeconds) || 0,
      sectionScores: attemptData.sectionScores || [],
      answers: attemptData.answers || {},
      attemptedAt: attemptData.attemptedAt || new Date()
    };

    const doc = await AttemptModel.create(attempt);
    await this.incrementMockAttempts(attempt.mockId, attempt.mockType === 'FULL');
    return { ...doc.toObject(), id: attempt.id };
  }

  async getUserAttempts(userId) {
    const docs = await AttemptModel.find({ userId }).sort({ attemptedAt: -1 }).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  async getAttemptById(id) {
    const doc = await AttemptModel.findOne(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async calculateUserStreak(userId) {
    const attempts = await this.getUserAttempts(userId);

    if (!attempts || attempts.length === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        isActiveToday: false,
        lastAttemptDate: null,
        totalAttemptedDays: 0,
        recentActiveDates: []
      };
    }

    const dateSet = new Set();
    attempts.forEach(a => {
      const d = a.attemptedAt || a.timestamp || a.createdAt;
      if (d) {
        const dateStr = new Date(d).toISOString().split('T')[0];
        dateSet.add(dateStr);
      }
    });

    const uniqueDates = Array.from(dateSet).sort().reverse();
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

    const isActiveToday = uniqueDates.includes(todayStr);

    let currentStreak = 0;
    if (uniqueDates[0] === todayStr || uniqueDates[0] === yesterdayStr) {
      let checkDate = new Date();
      if (!isActiveToday) {
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (true) {
        const dStr = checkDate.toISOString().split('T')[0];
        if (dateSet.has(dStr)) {
          currentStreak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    const sortedAsc = Array.from(dateSet).sort();
    let longestStreak = 0;
    let tempStreak = 0;
    let prevTime = null;

    for (const dStr of sortedAsc) {
      const currTime = new Date(dStr).getTime();
      if (prevTime === null) {
        tempStreak = 1;
      } else {
        const diffDays = Math.round((currTime - prevTime) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          tempStreak++;
        } else if (diffDays > 1) {
          tempStreak = 1;
        }
      }
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
      prevTime = currTime;
    }

    return {
      currentStreak,
      longestStreak: Math.max(longestStreak, currentStreak),
      isActiveToday,
      lastAttemptDate: uniqueDates[0] || null,
      totalAttemptedDays: uniqueDates.length,
      recentActiveDates: uniqueDates.slice(0, 10)
    };
  }

  async getExamWiseMocksForUser(userId) {
    const allMocks = await this.getMocks();
    const attempts = await this.getUserAttempts(userId);

    const attemptsMap = new Map();
    attempts.forEach(att => {
      if (!attemptsMap.has(att.mockId)) {
        attemptsMap.set(att.mockId, att);
      }
    });

    const categoryGroups = {};

    allMocks.forEach(mock => {
      const cat = mock.category || 'General Exams';
      if (!categoryGroups[cat]) {
        categoryGroups[cat] = [];
      }

      const userAttempt = attemptsMap.get(mock.id);
      const isAttempted = Boolean(userAttempt);

      categoryGroups[cat].push({
        id: mock.id,
        title: mock.title,
        category: mock.category,
        examYear: mock.examYear,
        shift: mock.shift,
        shiftTiming: mock.shiftTiming,
        mockType: mock.mockType,
        totalQuestions: mock.totalQuestions,
        durationMinutes: mock.durationMinutes,
        isSolved: mock.isSolved,
        isAttempted,
        status: isAttempted ? 'ATTEMPTED' : 'UNATTEMPTED',
        attemptDetails: isAttempted
          ? {
              attemptId: userAttempt.id,
              score: userAttempt.score,
              maxScore: userAttempt.maxScore || 200,
              accuracy: userAttempt.accuracy,
              percentile: userAttempt.percentile,
              rank: userAttempt.rank,
              totalCandidates: userAttempt.totalCandidates,
              correctAnswers: userAttempt.correctAnswers,
              wrongAnswers: userAttempt.wrongAnswers,
              unattempted: userAttempt.unattempted,
              timeTakenSeconds: userAttempt.timeTakenSeconds,
              attemptedAt: userAttempt.attemptedAt || userAttempt.timestamp
            }
          : null,
        actions: isAttempted
          ? [
              {
                id: 'check_result',
                label: 'Check Result',
                type: 'primary',
                url: `/test/${mock.id}?result=true&attemptId=${userAttempt.id}`,
                apiEndpoint: `/api/user/attempts/${userAttempt.id}`,
                action: 'CHECK_RESULT'
              },
              {
                id: 'reattempt_test',
                label: 'Reattempt Test',
                type: 'secondary',
                url: `/test/${mock.id}?reattempt=true`,
                apiEndpoint: `/api/mocks/${mock.id}/attempt`,
                action: 'REATTEMPT'
              }
            ]
          : [
              {
                id: 'attempt_now',
                label: 'Attempt Now',
                type: 'primary',
                url: `/test/${mock.id}`,
                apiEndpoint: `/api/mocks/${mock.id}/attempt`,
                action: 'ATTEMPT_NOW'
              }
            ]
      });
    });

    const seriesList = Object.keys(categoryGroups).map(catName => {
      const mocksInCat = categoryGroups[catName];
      const attemptedCount = mocksInCat.filter(m => m.isAttempted).length;
      return {
        categoryName: catName,
        totalMocks: mocksInCat.length,
        attemptedCount,
        unattemptedCount: mocksInCat.length - attemptedCount,
        completionPercentage: mocksInCat.length > 0 ? Math.round((attemptedCount / mocksInCat.length) * 100) : 0,
        mocks: mocksInCat
      };
    });

    const totalMocksCount = allMocks.length;
    const totalAttemptedMocks = attemptsMap.size;

    return {
      series: seriesList,
      summary: {
        totalCategories: seriesList.length,
        totalMocks: totalMocksCount,
        attemptedMocks: totalAttemptedMocks,
        unattemptedMocks: totalMocksCount - totalAttemptedMocks,
        overallCompletionPercentage: totalMocksCount > 0 ? Math.round((totalAttemptedMocks / totalMocksCount) * 100) : 0
      }
    };
  }

  // --- Mocks ---
  isMockPublished(mock) {
    if (!mock) return false;
    return mock.status !== 'PENDING_REVIEW' && mock.status !== 'REJECTED' && mock.isPublished !== false;
  }

  evaluateQuestionFlags(q) {
    const flags = [];
    const text = String(q?.en?.text || q?.text || q?.questionText || '').trim();
    const rawOpts = q?.en?.options || q?.options || [];
    const opts = Array.isArray(rawOpts) ? rawOpts.map(o => String(typeof o === 'string' ? o : (o?.text || '')).trim()) : [];

    if (text.length < 10) flags.push('Short question text');
    if (opts.length < 4) flags.push('Missing options (<4)');
    if (opts.some(o => !o || /^Option\s*[1-4]$/i.test(o))) flags.push('Placeholder/empty option');
    const uniqueOpts = new Set(opts.filter(Boolean).map(o => o.toLowerCase()));
    if (opts.length >= 4 && uniqueOpts.size < 4) flags.push('Duplicate options');
    const ansIdx = Number(q?.correctOptionIndex);
    if (Number.isNaN(ansIdx) || ansIdx < 0 || ansIdx > 3) flags.push('Invalid answer key');
    return flags;
  }

  async getMocks({ category, examYear, shift, letter, search, type, status, includeUnpublished = false, summaryOnly = false } = {}) {
    const andConditions = [];

    if (!includeUnpublished) {
      andConditions.push(
        { status: { $nin: ['PENDING_REVIEW', 'REJECTED'] } },
        { isPublished: { $ne: false } }
      );
    } else if (status && status !== 'ALL') {
      if (status === 'PENDING_REVIEW') {
        andConditions.push({ $or: [{ status: 'PENDING_REVIEW' }, { isPublished: false }] });
      } else if (status === 'PUBLISHED') {
        andConditions.push(
          { status: { $nin: ['PENDING_REVIEW', 'REJECTED'] } },
          { isPublished: { $ne: false } }
        );
      } else {
        andConditions.push({ status });
      }
    }

    if (category && category !== 'ALL') {
      const catRegex = { $regex: new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
      andConditions.push({
        $or: [
          { category: catRegex },
          { targetCategories: { $elemMatch: catRegex } }
        ]
      });
    }

    if (type && type !== 'ALL') {
      if (type === 'FULL') {
        andConditions.push({ mockType: 'FULL' });
      } else if (type === 'SECTIONAL') {
        andConditions.push({ mockType: 'SECTIONAL' });
      } else if (type === 'SOLVED') {
        andConditions.push({ isSolved: true });
      }
    }

    if (examYear && examYear !== 'ALL') {
      andConditions.push({ examYear: Number(examYear) });
    }

    if (shift && shift !== 'ALL') {
      andConditions.push({
        $or: [
          { shift: { $regex: shift, $options: 'i' } },
          { shiftTiming: shift }
        ]
      });
    }

    if (search && search.trim()) {
      const q = search.trim();
      const searchRegex = { $regex: q, $options: 'i' };
      andConditions.push({
        $or: [
          { title: searchRegex },
          { category: searchRegex },
          { shift: searchRegex }
        ]
      });
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};
    let findCursor = MockModel.find(query);
    if (summaryOnly) {
      findCursor = findCursor.select('-questions -questionSignatures -fileHash -sourceUrl -slotKey -verifiedBy -batchId -__v');
    }
    const docs = await findCursor.sort({ createdAt: -1 }).lean();
    return docs.map(d => {
      const clean = stripMongoMeta(d);
      return {
        ...clean,
        isPublished: this.isMockPublished(d),
        status: this.isMockPublished(d) ? 'PUBLISHED' : (d.status || 'PENDING_REVIEW')
      };
    });
  }

  async getAdminMocksSummary({ status = 'ALL', category = 'ALL', type = 'ALL', search = '' } = {}) {
    const allDocs = await MockModel.find({}).sort({ createdAt: -1 }).lean();

    let pendingCount = 0;
    let publishedCount = 0;

    const summarized = allDocs.map(d => {
      const published = this.isMockPublished(d);
      const resolvedStatus = published ? 'PUBLISHED' : (d.status || 'PENDING_REVIEW');
      if (published) publishedCount++;
      else pendingCount++;

      const qs = Array.isArray(d.questions) ? d.questions : [];
      let flaggedCount = 0;
      for (const q of qs) {
        if (this.evaluateQuestionFlags(q).length > 0) flaggedCount++;
      }

      const { questions, questionSignatures, ...rest } = d;
      return {
        ...rest,
        id: d.id || String(d._id),
        status: resolvedStatus,
        isPublished: published,
        totalQuestions: d.totalQuestions || qs.length,
        flaggedCount
      };
    });

    const filtered = summarized.filter(m => {
      if (status && status !== 'ALL' && m.status !== status) return false;
      if (type && type !== 'ALL' && m.mockType !== type) return false;
      if (category && category !== 'ALL') {
        const cLow = category.toLowerCase();
        const matchesCat = (m.category || '').toLowerCase() === cLow ||
          (Array.isArray(m.targetCategories) && m.targetCategories.some(tc => tc.toLowerCase() === cLow));
        if (!matchesCat) return false;
      }
      if (search && search.trim()) {
        const s = search.trim().toLowerCase();
        const hay = `${m.title || ''} ${m.category || ''} ${m.shift || ''} ${m.examDate || ''}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    });

    return {
      mocks: filtered,
      counts: {
        all: allDocs.length,
        pending: pendingCount,
        published: publishedCount
      }
    };
  }

  async getMockById(id) {
    const doc = await MockModel.findOne(buildIdFilter(id)).lean();
    if (!doc) return null;
    const published = this.isMockPublished(doc);
    return {
      ...doc,
      id: doc.id || String(doc._id),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  // --- Redundancy & Duplicate Mock Check ---
  async checkMockRedundancy(candidateMock, threshold = 0.90) {
    const existingMocks = await MockModel.find({
      mockType: candidateMock.mockType || 'FULL'
    }).lean();

    return findRedundantMock(candidateMock, existingMocks, threshold);
  }

  async findMockBySourceUrl(url) {
    if (!url) return null;
    const norm = normalizeCanonicalUrl(url);
    const all = await MockModel.find({ mockType: 'FULL' }).lean();
    return all.find(m => m.sourceUrl && normalizeCanonicalUrl(m.sourceUrl) === norm) || null;
  }

  async findMockBySlotKey(slotKey) {
    if (!slotKey) return null;
    return await MockModel.findOne({ slotKey }).lean();
  }

  async saveMock(mockData) {
    const doc = await MockModel.findOneAndUpdate(
      { id: mockData.id },
      { $set: mockData },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    const published = this.isMockPublished(doc);
    return {
      ...doc,
      id: doc.id || String(doc._id),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  async updateMock(id, updates) {
    const doc = await MockModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();
    if (!doc) return null;
    const published = this.isMockPublished(doc);
    return {
      ...doc,
      id: doc.id || String(doc._id),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  async approveMock(id, adminIdentity = 'Admin') {
    return await this.updateMock(id, {
      status: 'PUBLISHED',
      isPublished: true,
      isLive: true,
      verifiedAt: new Date(),
      verifiedBy: adminIdentity
    });
  }

  async approveBulkMocks({ mockIds = [], approveAllPending = false } = {}, adminIdentity = 'Admin') {
    const filter = approveAllPending
      ? { $or: [{ status: 'PENDING_REVIEW' }, { isPublished: false }] }
      : { id: { $in: mockIds } };

    const res = await MockModel.updateMany(filter, {
      $set: {
        status: 'PUBLISHED',
        isPublished: true,
        isLive: true,
        verifiedAt: new Date(),
        verifiedBy: adminIdentity
      }
    });
    return { modifiedCount: res.modifiedCount || 0 };
  }

  async unpublishMock(id) {
    return await this.updateMock(id, {
      status: 'PENDING_REVIEW',
      isPublished: false,
      isLive: false,
      verifiedAt: null,
      verifiedBy: null
    });
  }

  async createMock(mockData, questions = []) {
    const qList = (questions && questions.length > 0) ? questions : (mockData.questions || []);
    const fullData = {
      attemptsFull: 0,
      attemptsSectional: 0,
      isSolved: true,
      status: mockData.status || 'PENDING_REVIEW',
      isPublished: mockData.isPublished !== undefined ? Boolean(mockData.isPublished) : false,
      isLive: mockData.isLive !== undefined ? Boolean(mockData.isLive) : false,
      ...mockData,
      id: mockData.id || `mock_${crypto.randomUUID()}`,
      questions: qList,
      totalQuestions: mockData.totalQuestions || qList.length,
      questionSignatures: mockData.questionSignatures || extractQuestionSignatures(qList)
    };
    return await this.saveMock(fullData);
  }

  async deleteMock(id) {
    if (!id) return false;
    const target = await this.getMockById(id);
    if (!target) return false;
    await MockModel.deleteOne({ id: target.id });
    await AttemptModel.deleteMany({ mockId: target.id });
    return true;
  }

  async deleteAllMocks(scope = 'ALL') {
    let filter = {};
    if (scope === 'PENDING_REVIEW') {
      filter = { $or: [{ status: 'PENDING_REVIEW' }, { isPublished: false }] };
    } else if (scope === 'PUBLISHED') {
      filter = {
        status: { $nin: ['PENDING_REVIEW', 'REJECTED'] },
        isPublished: { $ne: false }
      };
    }

    if (scope === 'ALL') {
      const res = await MockModel.deleteMany({});
      await AttemptModel.deleteMany({});
      return { deletedCount: res.deletedCount || 0 };
    }

    const targets = await MockModel.find(filter).select('id').lean();
    const targetIds = targets.map(t => t.id).filter(Boolean);
    const res = await MockModel.deleteMany(filter);
    if (targetIds.length > 0) {
      await AttemptModel.deleteMany({ mockId: { $in: targetIds } });
    }
    return { deletedCount: res.deletedCount || 0 };
  }

  async getQuestionsByMockId(mockId) {
    const mock = await this.getMockById(mockId);
    if (!mock) return [];
    return Array.isArray(mock.questions) ? mock.questions : [];
  }

  async incrementMockAttempts(id, isFull = true) {
    const update = isFull ? { $inc: { attemptsFull: 1 } } : { $inc: { attemptsSectional: 1 } };
    await MockModel.updateOne({ id }, update);
  }

  // --- Reviews ---
  async getReviews({ sort = 'newest' } = {}) {
    const sortOption = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
    const list = await ReviewModel.find({}).sort(sortOption).lean();

    const total = list.length;
    const sum = list.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    const average = total > 0 ? (sum / total).toFixed(1) : 0;

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    list.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      breakdown[star] = (breakdown[star] || 0) + 1;
    });

    return {
      reviews: list.map(stripMongoMeta),
      metrics: {
        totalReviews: total,
        averageRating: Number(average),
        breakdown
      }
    };
  }

  async createReview(reviewData) {
    const newReview = {
      id: `rev_${crypto.randomUUID()}`,
      ...reviewData
    };
    const doc = await ReviewModel.create(newReview);
    return stripMongoMeta(doc.toObject());
  }

  // --- Stories ---
  async getStories() {
    const docs = await StoryModel.find({}).sort({ createdAt: -1 }).lean();
    return docs.map(stripMongoMeta);
  }

  async createStory(storyData) {
    const newStory = {
      id: `story_${crypto.randomUUID()}`,
      avatar: (storyData.candidateName || 'Candidate').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
      ...storyData
    };
    const doc = await StoryModel.create(newStory);
    return stripMongoMeta(doc.toObject());
  }

  async deleteStory(id) {
    const doc = await StoryModel.findOneAndDelete(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  // --- Submissions ---
  async getSubmissions(filter = {}) {
    const query = {};
    if (filter.status && filter.status !== 'ALL') {
      query.status = filter.status;
    }
    if (filter.search) {
      const searchRegex = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { examTitle: searchRegex },
        { examName: searchRegex },
        { category: searchRegex },
        { submittedBy: searchRegex }
      ];
    }
    const docs = await SubmissionModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map(stripMongoMeta);
  }

  async getSubmissionById(id) {
    const doc = await SubmissionModel.findOne(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  async createSubmission(submissionData) {
    const sub = {
      id: `sub_${crypto.randomUUID()}`,
      status: 'Pending Review',
      ...submissionData
    };
    const doc = await SubmissionModel.create(sub);
    return stripMongoMeta(doc.toObject());
  }

  async updateSubmission(id, updateData) {
    const doc = await SubmissionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updateData },
      { returnDocument: 'after' }
    ).lean();
    return stripMongoMeta(doc);
  }

  async updateSubmissionStatus(id, status, extraFields = {}) {
    const doc = await SubmissionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: { status, ...extraFields } },
      { returnDocument: 'after' }
    ).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async deleteSubmission(id) {
    const doc = await SubmissionModel.findOneAndDelete(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  // --- Question Bank Methods ---
  async saveQuestionsToBank(questions) {
    if (!Array.isArray(questions) || questions.length === 0) return { inserted: 0, updated: 0 };
    let inserted = 0;
    let updated = 0;

    for (const q of questions) {
      const res = await QuestionModel.updateOne(
        { id: q.id },
        { $set: q },
        { upsert: true }
      );
      if (res.upsertedCount > 0) inserted++;
      else if (res.modifiedCount > 0) updated++;
    }

    return { inserted, updated, total: questions.length };
  }

  async getQuestionBankStats({ category } = {}) {
    const match = {};
    if (category && category !== 'ALL') {
      match.category = { $regex: new RegExp(`^${category}$`, 'i') };
    }

    const totalQuestions = await QuestionModel.countDocuments(match);
    const confirmedCount = await QuestionModel.countDocuments({ ...match, answerStatus: 'confirmed' });
    const pendingCount = await QuestionModel.countDocuments({ ...match, answerStatus: { $ne: 'confirmed' } });
    const validatedCount = await QuestionModel.countDocuments({ ...match, isValidated: true });

    // Subject breakdown
    const subjectAgg = await QuestionModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$subject',
          total: { $sum: 1 },
          confirmed: { $sum: { $cond: [{ $eq: ['$answerStatus', 'confirmed'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $ne: ['$answerStatus', 'confirmed'] }, 1, 0] } },
          unused: { $sum: { $cond: [{ $eq: [{ $size: { $ifNull: ['$usedInMockIds', []] } }, 0] }, 1, 0] } }
        }
      },
      { $sort: { total: -1 } }
    ]);

    const subjects = {};
    subjectAgg.forEach(s => {
      subjects[s._id] = {
        total: s.total,
        confirmed: s.confirmed,
        pending: s.pending,
        unused: s.unused
      };
    });

    return {
      totalQuestions,
      confirmedCount,
      pendingCount,
      validatedCount,
      subjects
    };
  }

  async getQuestionsFromBank({ subject, category, search, answerStatus, page = 1, limit = 50 } = {}) {
    const query = {};
    if (subject && subject !== 'ALL') query.subject = subject;
    if (category && category !== 'ALL') query.category = { $regex: new RegExp(`^${category}$`, 'i') };
    if (answerStatus && answerStatus !== 'ALL') query.answerStatus = answerStatus;

    if (search && search.trim()) {
      const s = search.trim();
      query.$or = [
        { questionText: { $regex: s, $options: 'i' } },
        { topic: { $regex: s, $options: 'i' } },
        { id: { $regex: s, $options: 'i' } }
      ];
    }

    const total = await QuestionModel.countDocuments(query);
    const docs = await QuestionModel.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return {
      questions: docs.map(d => ({ ...d, id: d.id || String(d._id) })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getQuestionById(id) {
    const doc = await QuestionModel.findOne(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async updateQuestionInBank(id, updates) {
    const doc = await QuestionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async deleteQuestionFromBank(id) {
    const doc = await QuestionModel.findOneAndDelete(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async deleteQuestionsByBatchId(batchId) {
    if (!batchId) return { deletedCount: 0 };
    const res = await QuestionModel.deleteMany({ batchId });
    return { deletedCount: res.deletedCount || 0 };
  }

  async clearQuestionBank(category = null) {
    const query = category && category !== 'ALL' ? { category: new RegExp(`^${category}$`, 'i') } : {};
    const res = await QuestionModel.deleteMany(query);
    return { deletedCount: res.deletedCount || 0 };
  }

  async deleteUsedQuestionsFromBank(questionIds) {
    if (!Array.isArray(questionIds) || questionIds.length === 0) return { deletedCount: 0 };
    const res = await QuestionModel.deleteMany({ id: { $in: questionIds } });
    return { deletedCount: res.deletedCount || 0 };
  }

  async tagQuestionsUsedInMock(questionIds, mockId) {
    if (!Array.isArray(questionIds) || questionIds.length === 0 || !mockId) return;
    await QuestionModel.updateMany(
      { id: { $in: questionIds } },
      { $addToSet: { usedInMockIds: mockId } }
    );
  }

  async getAllBankQuestionsForPattern(category, examType) {
    const query = { isValidated: true };
    const orConditions = [];

    if (examType && examType !== 'ALL') {
      orConditions.push({ examName: { $regex: new RegExp(examType, 'i') } });
      orConditions.push({ category: { $regex: new RegExp(examType, 'i') } });
    }

    if (category && category !== 'ALL') {
      orConditions.push({ category: { $regex: new RegExp(`^${category}$`, 'i') } });
      orConditions.push({ subCategories: { $in: [category] } });
    }

    if (orConditions.length > 0) {
      query.$or = orConditions;
    }

    const docs = await QuestionModel.find(query).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  // --- Exam Patterns ---
  normalizePatternDoc(doc) {
    if (!doc) return null;
    const sections = Array.isArray(doc.sections) ? doc.sections : [];
    const firstSec = sections[0];
    const isSecTimer = doc.timerType === 'SECTIONAL' || Boolean(doc.rules?.sectionalTimer);
    const derivedSecDuration =
      doc.sectionalPattern?.durationMinutes ||
      doc.rules?.sectionalDurationMinutes ||
      (firstSec?.durationMinutes > 0 ? firstSec.durationMinutes : 0) ||
      (sections.length > 0 ? Math.max(1, Math.round((doc.durationMinutes || 60) / sections.length)) : 20);
    const derivedSecQs =
      doc.sectionalPattern?.questionsPerTest ||
      firstSec?.questionCount ||
      25;
    const derivedSecSubs =
      doc.sectionalPattern?.subsections ||
      firstSec?.subsections ||
      doc.rules?.subsectionsPerSubject ||
      1;

    return {
      ...doc,
      id: doc.id || String(doc._id),
      rules: {
        noSectionSwitch: doc.rules?.noSectionSwitch !== false,
        sectionalTimer: Boolean(doc.rules?.sectionalTimer ?? (doc.timerType === 'SECTIONAL')),
        sectionalDurationMinutes: Number(doc.rules?.sectionalDurationMinutes || 0),
        subsectionsPerSubject: Math.max(1, Number(doc.rules?.subsectionsPerSubject || 1))
      },
      sectionalPattern: {
        timerType: doc.sectionalPattern?.timerType || (isSecTimer ? 'SECTIONAL' : 'COLLECTIVE'),
        durationMinutes: Math.max(1, Number(derivedSecDuration)),
        questionsPerTest: Math.max(1, Number(derivedSecQs)),
        subsections: Math.max(1, Number(derivedSecSubs)),
        correctMarks:
          doc.sectionalPattern?.correctMarks !== undefined
            ? Number(doc.sectionalPattern.correctMarks)
            : Number(doc.correctMarks ?? 1),
        negativeMarking:
          doc.sectionalPattern?.negativeMarking !== undefined
            ? Math.abs(Number(doc.sectionalPattern.negativeMarking))
            : Math.abs(Number(doc.negativeMarking ?? 0.25)),
        noSectionSwitch:
          doc.sectionalPattern?.noSectionSwitch !== undefined
            ? Boolean(doc.sectionalPattern.noSectionSwitch)
            : doc.rules?.noSectionSwitch !== false
      }
    };
  }

  async getExamPatterns({ examType } = {}) {
    const query = {};
    if (examType && examType !== 'ALL') query.examType = examType;
    const docs = await ExamPatternModel.find(query).sort({ isDefault: -1, createdAt: 1 }).lean();
    return docs.map(d => this.normalizePatternDoc(d));
  }

  async getExamPatternById(id) {
    const doc = await ExamPatternModel.findOne(buildIdFilter(id)).lean();
    return this.normalizePatternDoc(doc);
  }

  async saveExamPattern(patternData) {
    const id = patternData.id || `pat_${crypto.randomUUID()}`;
    const doc = await ExamPatternModel.findOneAndUpdate(
      { id },
      { $set: { ...patternData, id } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    return this.normalizePatternDoc(doc);
  }

  async deleteExamPattern(id) {
    const result = await ExamPatternModel.deleteOne(buildIdFilter(id));
    return { deletedCount: result.deletedCount || 0 };
  }

  async syncMocksWithPattern(pattern, previousPattern = null) {
    if (!pattern) return 0;
    const escapeRegex = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const examTypes = new Set(
      [pattern.examType, previousPattern?.examType]
        .filter(Boolean)
        .map(v => String(v).trim().toUpperCase())
        .filter(v => v !== 'OTHER')
    );
    const categories = new Set(
      [...(pattern.targetCategories || []), ...(previousPattern?.targetCategories || [])]
        .filter(Boolean)
        .map(v => String(v).trim())
    );

    const orFilters = [];
    // If specific targetCategories are set on a non-default pattern, sync only those categories
    // so custom patterns sharing an examType (e.g. a second SSC variant) do not overwrite unrelated mocks.
    const shouldMatchExamType = examTypes.size > 0 && (Boolean(pattern.isDefault) || categories.size === 0);
    if (shouldMatchExamType) {
      orFilters.push({
        exam: { $in: Array.from(examTypes).map(t => new RegExp(`^${escapeRegex(t)}$`, 'i')) }
      });
    }
    if (categories.size > 0) {
      const catRegexes = Array.from(categories).map(c => new RegExp(`^${escapeRegex(c)}$`, 'i'));
      orFilters.push({ category: { $in: catRegexes } });
      orFilters.push({ targetCategories: { $in: catRegexes } });
    }
    if (orFilters.length === 0) return 0;

    const matchingMocks = await MockModel.find({ $or: orFilters })
      .select({ _id: 1, id: 1, mockType: 1, totalQuestions: 1, sections: 1 })
      .lean();

    if (matchingMocks.length === 0) return 0;

    const secPat = pattern.sectionalPattern || {};
    const fullCorrect = Number(pattern.correctMarks ?? 1);
    const fullNeg = Math.abs(Number(pattern.negativeMarking ?? 0.25));
    const secCorrect = Number(secPat.correctMarks ?? fullCorrect);
    const secNeg = Math.abs(Number(secPat.negativeMarking ?? fullNeg));
    const isFullSecTimer = pattern.timerType === 'SECTIONAL' || Boolean(pattern.rules?.sectionalTimer);
    const isSecTimer = secPat.timerType === 'SECTIONAL';

    const ops = matchingMocks.map((m) => {
      const qCount = Math.max(0, Number(m.totalQuestions || 0));
      if (m.mockType === 'SECTIONAL') {
        const secDur = Math.max(1, Number(secPat.durationMinutes || pattern.durationMinutes || 20));
        return {
          updateOne: {
            filter: { _id: m._id },
            update: {
              $set: {
                durationMinutes: secDur,
                totalMarks: qCount > 0 ? Number((qCount * secCorrect).toFixed(2)) : Number(secPat.questionsPerTest || 25) * secCorrect,
                markingScheme: { correct: secCorrect, incorrect: -secNeg },
                rules: {
                  noSectionSwitch: secPat.noSectionSwitch !== false,
                  sectionalTimer: isSecTimer,
                  sectionalDurationMinutes: isSecTimer ? secDur : 0,
                  timerMinutes: secDur,
                  subsectionsPerSubject: Math.max(1, Number(secPat.subsections || 1))
                }
              }
            }
          }
        };
      }
      const fullDur = Math.max(1, Number(pattern.durationMinutes || 120));
      const fullSecDur = isFullSecTimer
        ? Math.max(1, Number(pattern.rules?.sectionalDurationMinutes || Math.round(fullDur / Math.max(1, (pattern.sections || []).length))))
        : 0;
      return {
        updateOne: {
          filter: { _id: m._id },
          update: {
            $set: {
              durationMinutes: fullDur,
              totalMarks: qCount > 0 ? Number((qCount * fullCorrect).toFixed(2)) : Number(pattern.totalMarks || 0),
              markingScheme: { correct: fullCorrect, incorrect: -fullNeg },
              rules: {
                noSectionSwitch: pattern.rules?.noSectionSwitch !== false,
                sectionalTimer: isFullSecTimer,
                sectionalDurationMinutes: fullSecDur,
                timerMinutes: fullDur,
                subsectionsPerSubject: Math.max(1, Number(pattern.rules?.subsectionsPerSubject || 1))
              }
            }
          }
        }
      };
    });

    const bulkRes = await MockModel.bulkWrite(ops);
    return bulkRes.modifiedCount ?? ops.length;
  }
}

export const db = new MongoDataStore();
export default db;
