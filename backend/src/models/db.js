import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isMongoConnected } from '../config/db.js';
import { redactSensitiveText } from '../config/security.js';
import { UserModel } from './User.model.js';
import { PendingRegistrationModel } from './PendingRegistration.model.js';
import { AttemptModel } from './Attempt.model.js';
import { MockModel } from './Mock.model.js';
import { ReviewModel, StoryModel, SubmissionModel } from './Extra.models.js';
import { QuestionModel } from './Question.model.js';
import { ExamPatternModel } from './ExamPattern.model.js';
import { normalizeMobile } from '../utils/validators.js';
import {
  findRedundantMock,
  normalizeCanonicalUrl,
  extractQuestionSignatures
} from '../utils/deduplication.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_USER_SELECT = '-passwordHash -emailVerificationToken -emailVerificationExpiresAt -lastLoginIp -__v';
const AUTH_USER_SELECT = '-emailVerificationToken -emailVerificationExpiresAt -lastLoginIp -__v';

const ALLOWED_USER_UPDATE_FIELDS = new Set([
  'name',
  'mobile',
  'role',
  'targetExam',
  'avatar',
  'status',
  'isEmailVerified',
  'isMobileVerified',
  'passwordHash',
  'emailVerificationToken',
  'emailVerificationExpiresAt',
  'lastLoginAt',
  'lastLoginIp',
  'loginCount'
]);

const stripMongoMeta = (doc) => {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return { ...rest, id: doc.id || String(_id) };
};

const escapeRegex = (value) => String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toSafePositiveInt = (value, fallback, max = Number.MAX_SAFE_INTEGER) => {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
};

const toIsoDateKey = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
};

const pickAllowedFields = (source, allowedSet) => {
  const safe = {};
  if (!source || typeof source !== 'object') return safe;
  for (const key of Object.keys(source)) {
    if (allowedSet.has(key) && source[key] !== undefined) {
      safe[key] = source[key];
    }
  }
  return safe;
};

function buildIdFilter(id) {
  if (!id || (typeof id !== 'string' && !(id instanceof mongoose.Types.ObjectId))) {
    return { _id: null };
  }
  const strId = String(id).trim();
  if (!strId) return { _id: null };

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
   * Verifies database collections on startup.
   * - Never seeds static/hardcoded exam patterns (all patterns come from Admin -> Exam Patterns).
   * - Optionally provisions an initial admin strictly from server-only env vars without logging credentials or email.
   */
  async seedInitialData() {
    try {
      if (!isMongoConnected()) {
        console.warn('[MongoDataStore] Skipping initialization: database not connected.');
        return;
      }

      console.log('[MongoDataStore] Checking database collections for initialization...');

      // 1. Optional one-time admin bootstrap strictly from server-only environment variables
      const adminCount = await UserModel.countDocuments({ role: 'admin' });
      if (adminCount === 0) {
        const envAdminEmail = typeof process.env.ADMIN_EMAIL === 'string'
          ? process.env.ADMIN_EMAIL.trim().toLowerCase()
          : '';
        const envAdminPassword = typeof process.env.ADMIN_PASSWORD === 'string'
          ? process.env.ADMIN_PASSWORD
          : '';

        const hasValidEmail = EMAIL_RE.test(envAdminEmail);
        const hasStrongPassword = envAdminPassword.trim().length >= 12;

        if (hasValidEmail && hasStrongPassword) {
          const existingAccount = await UserModel.findOne({ email: envAdminEmail })
            .select('_id role')
            .lean();

          if (!existingAccount) {
            const passwordHash = await bcrypt.hash(envAdminPassword, 12);
            await UserModel.create({
              id: `usr_${crypto.randomUUID()}`,
              name: process.env.ADMIN_NAME?.trim() || 'Examvory Admin',
              email: envAdminEmail,
              passwordHash,
              role: 'admin',
              targetExam: 'All Government Exams',
              avatar: 'EX',
              status: 'active',
              isEmailVerified: true,
              isMobileVerified: true
            });
            console.log('[MongoDataStore] Initial admin account provisioned from environment configuration.');
          } else {
            console.warn('[MongoDataStore] Admin bootstrap skipped: configured email already belongs to an existing account.');
          }
        } else {
          console.warn('[MongoDataStore] No admin account exists. Configure valid ADMIN_EMAIL and a strong ADMIN_PASSWORD (12+ chars) in server-only environment variables.');
        }
      }

      // 2. Exam patterns are managed exclusively via Admin -> Exam Patterns (no static seed data)
      const patternCount = await ExamPatternModel.countDocuments();
      if (patternCount === 0) {
        console.warn('[MongoDataStore] No exam patterns configured yet. Create patterns in Admin -> Exam Patterns.');
      }

      this.isSeeded = true;
      console.log('[MongoDataStore] Database collections verified successfully.');
    } catch (err) {
      console.error('[MongoDataStore] Error during database initialization:', redactSensitiveText(err?.message || ''));
    }
  }

  // --- Pending Registrations (Pre-Verification Gate) ---
  async findPendingRegistrationByToken(token) {
    if (!token || typeof token !== 'string') return null;
    const doc = await PendingRegistrationModel.findOne({ token: token.trim() })
      .select('-__v')
      .lean();
    return stripMongoMeta(doc);
  }

  async findPendingRegistrationByEmail(email) {
    if (!email || typeof email !== 'string') return null;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return null;
    const doc = await PendingRegistrationModel.findOne({ email: cleanEmail })
      .select('-__v')
      .lean();
    return stripMongoMeta(doc);
  }

  async savePendingRegistration(data) {
    if (!data || typeof data.email !== 'string' || typeof data.name !== 'string') {
      throw new Error('Valid name and email are required for pending registration.');
    }
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanName = data.name.trim();
    const avatar = data.avatar || cleanName.split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'CA';

    const doc = await PendingRegistrationModel.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: {
          token: String(data.token || ''),
          name: cleanName,
          email: cleanEmail,
          mobile: normalizeMobile(data.mobile),
          passwordHash: data.passwordHash,
          targetExam: typeof data.targetExam === 'string' && data.targetExam.trim()
            ? data.targetExam.trim()
            : 'All Government Exams',
          avatar,
          registeredIp: typeof data.registeredIp === 'string' ? data.registeredIp : 'unknown',
          expiresAt: data.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
      },
      { upsert: true, returnDocument: 'after' }
    )
      .select('-__v')
      .lean();

    return stripMongoMeta(doc);
  }

  async deletePendingRegistration(tokenOrEmail) {
    if (!tokenOrEmail || typeof tokenOrEmail !== 'string') return;
    const clean = tokenOrEmail.trim();
    if (!clean) return;
    await PendingRegistrationModel.deleteMany({
      $or: [{ token: clean }, { email: clean.toLowerCase() }]
    });
  }

  // --- Users ---
  async findUserByEmail(email, { includePasswordHash = false } = {}) {
    if (!email || typeof email !== 'string') return null;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return null;

    const projection = includePasswordHash ? AUTH_USER_SELECT : SAFE_USER_SELECT;
    const doc = await UserModel.findOne({ email: cleanEmail }).select(projection).lean();
    return this.formatUserDoc(doc, { includePasswordHash });
  }

  async findUserByMobile(mobile, { includePasswordHash = false } = {}) {
    if (!mobile || typeof mobile !== 'string') return null;
    const cleanMobile = normalizeMobile(mobile);
    if (!cleanMobile) return null;

    const projection = includePasswordHash ? AUTH_USER_SELECT : SAFE_USER_SELECT;
    const doc = await UserModel.findOne({ mobile: cleanMobile }).select(projection).lean();
    return this.formatUserDoc(doc, { includePasswordHash });
  }

  async findUserById(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await UserModel.findOne(buildIdFilter(id)).select(SAFE_USER_SELECT).lean();
    return this.formatUserDoc(doc);
  }

  async findUserByVerificationToken(token) {
    if (!token || typeof token !== 'string') return null;
    const cleanToken = token.trim();
    if (!cleanToken) return null;
    const doc = await UserModel.findOne({ emailVerificationToken: cleanToken })
      .select(SAFE_USER_SELECT)
      .lean();
    return this.formatUserDoc(doc);
  }

  async createUser(userData) {
    if (!userData || typeof userData.name !== 'string' || typeof userData.email !== 'string') {
      throw new Error('Valid name and email are required to create a user.');
    }

    const cleanName = userData.name.trim();
    const cleanEmail = userData.email.trim().toLowerCase();
    const cleanMobile = normalizeMobile(userData.mobile) || undefined;
    const avatar = userData.avatar || cleanName.split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'CA';

    const newUser = {
      id: userData.id || `usr_${crypto.randomUUID()}`,
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      passwordHash: userData.passwordHash,
      role: userData.role === 'admin' ? 'admin' : 'candidate',
      targetExam: typeof userData.targetExam === 'string' && userData.targetExam.trim()
        ? userData.targetExam.trim()
        : 'All Government Exams',
      avatar,
      status: ['active', 'suspended', 'pending_verification'].includes(userData.status)
        ? userData.status
        : 'active',
      isEmailVerified: Boolean(userData.isEmailVerified),
      isMobileVerified: Boolean(userData.isMobileVerified),
      emailVerificationToken: userData.emailVerificationToken || null,
      emailVerificationExpiresAt: userData.emailVerificationExpiresAt || null,
      lastLoginAt: userData.lastLoginAt || null,
      lastLoginIp: userData.lastLoginIp || null,
      loginCount: Number(userData.loginCount) || 0
    };

    const doc = await UserModel.create(newUser);
    return this.formatUserDoc(doc.toObject());
  }

  async updateUser(id, updates) {
    if (!id || typeof id !== 'string') return null;
    const safeUpdates = pickAllowedFields(updates, ALLOWED_USER_UPDATE_FIELDS);
    if (Object.keys(safeUpdates).length === 0) {
      return this.findUserById(id);
    }

    const doc = await UserModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: safeUpdates },
      { returnDocument: 'after', runValidators: true }
    )
      .select(SAFE_USER_SELECT)
      .lean();
    return this.formatUserDoc(doc);
  }

  async getAllUsers({ search, role, status, page = 1, limit = 50 } = {}) {
    const query = {};
    if (typeof role === 'string' && role && role !== 'ALL') query.role = role;
    if (typeof status === 'string' && status && status !== 'ALL') query.status = status;

    if (typeof search === 'string' && search.trim()) {
      const safeRegex = { $regex: escapeRegex(search.trim()), $options: 'i' };
      query.$or = [
        { name: safeRegex },
        { email: safeRegex },
        { mobile: safeRegex }
      ];
    }

    const safePage = toSafePositiveInt(page, 1);
    const safeLimit = toSafePositiveInt(limit, 50, 10000);

    const total = await UserModel.countDocuments(query);
    const docs = await UserModel.find(query)
      .select(SAFE_USER_SELECT)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean();

    return {
      users: docs.map(d => this.formatUserDoc(d)),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit)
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
      lastLoginAt: doc.lastLoginAt || null,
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
    if (!attemptData || !attemptData.mockId) {
      throw new Error('mockId is required to record an attempt.');
    }

    const mockType = attemptData.mockType === 'SECTIONAL' ? 'SECTIONAL' : 'FULL';
    const attempt = {
      id: attemptData.id || `att_${crypto.randomUUID()}`,
      userId: attemptData.userId || 'anonymous',
      userEmail: attemptData.userEmail || '',
      userName: attemptData.userName || 'Candidate',
      mockId: String(attemptData.mockId),
      mockTitle: attemptData.mockTitle || 'Mock Test',
      examCategory: attemptData.examCategory || 'General',
      mockType,
      score: Number(attemptData.score) || 0,
      maxScore: Number(attemptData.maxScore) || 0,
      accuracy: Number(attemptData.accuracy) || 0,
      percentile: Number(attemptData.percentile) || 0,
      rank: Number(attemptData.rank) || 1,
      totalCandidates: Number(attemptData.totalCandidates) || 1,
      totalQuestions: Number(attemptData.totalQuestions) || 0,
      correctAnswers: Number(attemptData.correctAnswers) || 0,
      wrongAnswers: Number(attemptData.wrongAnswers) || 0,
      unattempted: Number(attemptData.unattempted) || 0,
      timeTakenSeconds: Number(attemptData.timeTakenSeconds) || 0,
      sectionScores: Array.isArray(attemptData.sectionScores) ? attemptData.sectionScores : [],
      answers: attemptData.answers && typeof attemptData.answers === 'object' ? attemptData.answers : {},
      attemptedAt: attemptData.attemptedAt || new Date()
    };

    const doc = await AttemptModel.create(attempt);
    await this.incrementMockAttempts(attempt.mockId, mockType === 'FULL');
    return stripMongoMeta(doc.toObject());
  }

  async getUserAttempts(userId) {
    if (!userId || typeof userId !== 'string') return [];
    const docs = await AttemptModel.find({ userId }).sort({ attemptedAt: -1 }).lean();
    return docs.map(stripMongoMeta);
  }

  async getAttemptById(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await AttemptModel.findOne(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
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
      const dateStr = toIsoDateKey(a.attemptedAt || a.timestamp || a.createdAt);
      if (dateStr) dateSet.add(dateStr);
    });

    if (dateSet.size === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        isActiveToday: false,
        lastAttemptDate: null,
        totalAttemptedDays: 0,
        recentActiveDates: []
      };
    }

    const uniqueDates = Array.from(dateSet).sort().reverse();
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

    const isActiveToday = uniqueDates.includes(todayStr);

    let currentStreak = 0;
    if (uniqueDates[0] === todayStr || uniqueDates[0] === yesterdayStr) {
      const checkDate = new Date();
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
      if (tempStreak > longestStreak) longestStreak = tempStreak;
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
    // summaryOnly avoids loading questions/answer keys into memory for dashboard views
    const allMocks = await this.getMocks({ summaryOnly: true });
    const attempts = await this.getUserAttempts(userId);

    const attemptsMap = new Map();
    attempts.forEach(att => {
      if (att.mockId && !attemptsMap.has(att.mockId)) {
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
              maxScore: userAttempt.maxScore || mock.totalMarks || 0,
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
        unattemptedMocks: Math.max(0, totalMocksCount - totalAttemptedMocks),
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
    const opts = Array.isArray(rawOpts)
      ? rawOpts.map(o => String(typeof o === 'string' ? o : (o?.text || '')).trim())
      : [];

    if (text.length < 10) flags.push('Short question text');
    if (opts.length < 4) flags.push('Missing options (<4)');
    if (opts.some(o => !o || /^Option\s*[1-4]$/i.test(o))) flags.push('Placeholder/empty option');
    const uniqueOpts = new Set(opts.filter(Boolean).map(o => o.toLowerCase()));
    if (opts.length >= 4 && uniqueOpts.size < 4) flags.push('Duplicate options');
    const ansIdx = Number(q?.correctOptionIndex);
    if (Number.isNaN(ansIdx) || ansIdx < 0 || ansIdx > 3) flags.push('Invalid answer key');
    return flags;
  }

  async getMocks({ category, examYear, shift, search, type, status, includeUnpublished = false, summaryOnly = false } = {}) {
    const andConditions = [];

    if (!includeUnpublished) {
      andConditions.push(
        { status: { $nin: ['PENDING_REVIEW', 'REJECTED'] } },
        { isPublished: { $ne: false } }
      );
    } else if (typeof status === 'string' && status && status !== 'ALL') {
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

    if (typeof category === 'string' && category && category !== 'ALL') {
      const catRegex = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
      andConditions.push({
        $or: [
          { category: catRegex },
          { targetCategories: { $elemMatch: catRegex } }
        ]
      });
    }

    if (typeof type === 'string' && type && type !== 'ALL') {
      if (type === 'FULL') andConditions.push({ mockType: 'FULL' });
      else if (type === 'SECTIONAL') andConditions.push({ mockType: 'SECTIONAL' });
      else if (type === 'SOLVED') andConditions.push({ isSolved: true });
    }

    if (examYear && examYear !== 'ALL') {
      const parsedYear = Number(examYear);
      if (Number.isFinite(parsedYear)) {
        andConditions.push({ examYear: parsedYear });
      }
    }

    if (typeof shift === 'string' && shift.trim() && shift !== 'ALL') {
      const cleanShift = shift.trim();
      andConditions.push({
        $or: [
          { shift: { $regex: escapeRegex(cleanShift), $options: 'i' } },
          { shiftTiming: cleanShift }
        ]
      });
    }

    if (typeof search === 'string' && search.trim()) {
      const searchRegex = { $regex: escapeRegex(search.trim()), $options: 'i' };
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
      const published = this.isMockPublished(d);
      return {
        ...clean,
        isPublished: published,
        status: published ? 'PUBLISHED' : (d.status || 'PENDING_REVIEW')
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

      const { questions, questionSignatures, ...rest } = stripMongoMeta(d);
      return {
        ...rest,
        status: resolvedStatus,
        isPublished: published,
        totalQuestions: d.totalQuestions || qs.length,
        flaggedCount
      };
    });

    const filtered = summarized.filter(m => {
      if (typeof status === 'string' && status && status !== 'ALL' && m.status !== status) return false;
      if (typeof type === 'string' && type && type !== 'ALL' && m.mockType !== type) return false;
      if (typeof category === 'string' && category && category !== 'ALL') {
        const cLow = category.trim().toLowerCase();
        const matchesCat =
          (m.category || '').toLowerCase() === cLow ||
          (Array.isArray(m.targetCategories) && m.targetCategories.some(tc => String(tc).toLowerCase() === cLow));
        if (!matchesCat) return false;
      }
      if (typeof search === 'string' && search.trim()) {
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
    if (!id || typeof id !== 'string') return null;
    const doc = await MockModel.findOne(buildIdFilter(id)).lean();
    if (!doc) return null;
    const published = this.isMockPublished(doc);
    return {
      ...stripMongoMeta(doc),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  // --- Redundancy & Duplicate Mock Check ---
  async checkMockRedundancy(candidateMock, threshold = 0.90) {
    if (!candidateMock || typeof candidateMock !== 'object') {
      return { isDuplicate: false, reason: '' };
    }
    const existingMocks = await MockModel.find({
      mockType: candidateMock.mockType === 'SECTIONAL' ? 'SECTIONAL' : 'FULL'
    })
      .select('id title category mockType examYear examDate shift fileHash sourceUrl slotKey questionSignatures')
      .lean();

    return findRedundantMock(candidateMock, existingMocks, threshold);
  }

  async findMockBySourceUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const norm = normalizeCanonicalUrl(url);
    if (!norm) return null;
    const all = await MockModel.find({ mockType: 'FULL', sourceUrl: { $exists: true, $ne: null } })
      .select('id title category sourceUrl mockType')
      .lean();
    const match = all.find(m => m.sourceUrl && normalizeCanonicalUrl(m.sourceUrl) === norm);
    return stripMongoMeta(match);
  }

  async findMockBySlotKey(slotKey) {
    if (!slotKey || typeof slotKey !== 'string') return null;
    const doc = await MockModel.findOne({ slotKey }).select('-questions -questionSignatures').lean();
    return stripMongoMeta(doc);
  }

  async saveMock(mockData) {
    if (!mockData || typeof mockData !== 'object' || !mockData.id || typeof mockData.id !== 'string') {
      throw new Error('A valid mock id is required to save a mock test.');
    }
    const { _id, __v, ...cleanData } = mockData;
    const doc = await MockModel.findOneAndUpdate(
      { id: cleanData.id },
      { $set: cleanData },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    const published = this.isMockPublished(doc);
    return {
      ...stripMongoMeta(doc),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  async updateMock(id, updates) {
    if (!id || typeof id !== 'string' || !updates || typeof updates !== 'object') return null;
    const { _id, __v, ...cleanUpdates } = updates;
    const doc = await MockModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: cleanUpdates },
      { returnDocument: 'after' }
    ).lean();
    if (!doc) return null;
    const published = this.isMockPublished(doc);
    return {
      ...stripMongoMeta(doc),
      isPublished: published,
      status: published ? 'PUBLISHED' : (doc.status || 'PENDING_REVIEW')
    };
  }

  async approveMock(id, adminIdentity = 'Admin') {
    return this.updateMock(id, {
      status: 'PUBLISHED',
      isPublished: true,
      isLive: true,
      verifiedAt: new Date(),
      verifiedBy: adminIdentity
    });
  }

  async approveBulkMocks({ mockIds = [], approveAllPending = false } = {}, adminIdentity = 'Admin') {
    const safeIds = Array.isArray(mockIds) ? mockIds.filter(x => typeof x === 'string' && x.trim()) : [];
    const filter = approveAllPending
      ? { $or: [{ status: 'PENDING_REVIEW' }, { isPublished: false }] }
      : { id: { $in: safeIds } };

    if (!approveAllPending && safeIds.length === 0) {
      return { modifiedCount: 0 };
    }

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
    return this.updateMock(id, {
      status: 'PENDING_REVIEW',
      isPublished: false,
      isLive: false,
      verifiedAt: null,
      verifiedBy: null
    });
  }

  async createMock(mockData, questions = []) {
    const qList = Array.isArray(questions) && questions.length > 0
      ? questions
      : (Array.isArray(mockData?.questions) ? mockData.questions : []);

    const fullData = {
      attemptsFull: 0,
      attemptsSectional: 0,
      isSolved: true,
      status: mockData?.status || 'PENDING_REVIEW',
      isPublished: mockData?.isPublished !== undefined ? Boolean(mockData.isPublished) : false,
      isLive: mockData?.isLive !== undefined ? Boolean(mockData.isLive) : false,
      ...mockData,
      id: mockData?.id || `mock_${crypto.randomUUID()}`,
      questions: qList,
      totalQuestions: mockData?.totalQuestions || qList.length,
      questionSignatures: mockData?.questionSignatures || extractQuestionSignatures(qList)
    };
    return this.saveMock(fullData);
  }

  async deleteMock(id) {
    if (!id || typeof id !== 'string') return false;
    const target = await MockModel.findOneAndDelete(buildIdFilter(id)).select('id').lean();
    if (!target) return false;
    await AttemptModel.deleteMany({ mockId: target.id || String(target._id) });
    return true;
  }

  async deleteAllMocks(scope = 'ALL') {
    if (scope === 'ALL') {
      const res = await MockModel.deleteMany({});
      await AttemptModel.deleteMany({});
      return { deletedCount: res.deletedCount || 0 };
    }

    let filter = {};
    if (scope === 'PENDING_REVIEW') {
      filter = { $or: [{ status: 'PENDING_REVIEW' }, { isPublished: false }] };
    } else if (scope === 'PUBLISHED') {
      filter = {
        status: { $nin: ['PENDING_REVIEW', 'REJECTED'] },
        isPublished: { $ne: false }
      };
    } else {
      return { deletedCount: 0 };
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
    if (!id || typeof id !== 'string') return;
    const update = isFull ? { $inc: { attemptsFull: 1 } } : { $inc: { attemptsSectional: 1 } };
    await MockModel.updateOne({ id }, update);
  }

  // --- Reviews ---
  async getReviews({ sort = 'newest' } = {}) {
    const sortOption = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
    const list = await ReviewModel.find({}).sort(sortOption).lean();

    const total = list.length;
    const sum = list.reduce((acc, curr) => acc + (Number(curr.rating) || 0), 0);
    const average = total > 0 ? (sum / total).toFixed(1) : 0;

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    list.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 1)));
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
    const name = typeof storyData?.candidateName === 'string' && storyData.candidateName.trim()
      ? storyData.candidateName.trim()
      : 'Candidate';
    const newStory = {
      id: `story_${crypto.randomUUID()}`,
      avatar: name.split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase(),
      ...storyData
    };
    const doc = await StoryModel.create(newStory);
    return stripMongoMeta(doc.toObject());
  }

  async deleteStory(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await StoryModel.findOneAndDelete(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  // --- Submissions ---
  async getSubmissions(filter = {}) {
    const query = {};
    if (typeof filter.status === 'string' && filter.status && filter.status !== 'ALL') {
      query.status = filter.status;
    }
    if (typeof filter.search === 'string' && filter.search.trim()) {
      const searchRegex = new RegExp(escapeRegex(filter.search.trim()), 'i');
      query.$or = [
        { examTitle: searchRegex },
        { examName: searchRegex },
        { category: searchRegex },
        { submittedBy: searchRegex },
        { originalFileName: searchRegex }
      ];
    }
    const docs = await SubmissionModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map(stripMongoMeta);
  }

  async getSubmissionById(id) {
    if (!id || typeof id !== 'string') return null;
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
    if (!id || typeof id !== 'string' || !updateData || typeof updateData !== 'object') return null;
    const { _id, __v, ...cleanUpdates } = updateData;
    const doc = await SubmissionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: cleanUpdates },
      { returnDocument: 'after' }
    ).lean();
    return stripMongoMeta(doc);
  }

  async updateSubmissionStatus(id, status, extraFields = {}) {
    if (!id || typeof id !== 'string' || typeof status !== 'string') return null;
    const { _id, __v, ...cleanExtras } = extraFields && typeof extraFields === 'object' ? extraFields : {};
    const doc = await SubmissionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: { status, ...cleanExtras } },
      { returnDocument: 'after' }
    ).lean();
    return stripMongoMeta(doc);
  }

  async deleteSubmission(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await SubmissionModel.findOneAndDelete(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  // --- Question Bank Methods ---
  async saveQuestionsToBank(questions) {
    if (!Array.isArray(questions) || questions.length === 0) {
      return { inserted: 0, updated: 0, total: 0 };
    }

    const ops = questions
      .filter(q => q && typeof q.id === 'string' && q.id.trim())
      .map(q => {
        const { _id, __v, ...cleanQ } = q;
        return {
          updateOne: {
            filter: { id: cleanQ.id },
            update: { $set: cleanQ },
            upsert: true
          }
        };
      });

    if (ops.length === 0) {
      return { inserted: 0, updated: 0, total: 0 };
    }

    const bulkRes = await QuestionModel.bulkWrite(ops, { ordered: false });
    return {
      inserted: bulkRes.upsertedCount || 0,
      updated: bulkRes.modifiedCount || 0,
      total: ops.length
    };
  }

  async getQuestionBankStats({ category } = {}) {
    const match = {};
    if (typeof category === 'string' && category.trim() && category !== 'ALL') {
      match.category = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
    }

    const [totalQuestions, confirmedCount, pendingCount, validatedCount, subjectAgg] = await Promise.all([
      QuestionModel.countDocuments(match),
      QuestionModel.countDocuments({ ...match, answerStatus: 'confirmed' }),
      QuestionModel.countDocuments({ ...match, answerStatus: { $ne: 'confirmed' } }),
      QuestionModel.countDocuments({ ...match, isValidated: true }),
      QuestionModel.aggregate([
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
      ])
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
    if (typeof subject === 'string' && subject && subject !== 'ALL') query.subject = subject;
    if (typeof category === 'string' && category.trim() && category !== 'ALL') {
      query.category = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
    }
    if (typeof answerStatus === 'string' && answerStatus && answerStatus !== 'ALL') {
      query.answerStatus = answerStatus;
    }

    if (typeof search === 'string' && search.trim()) {
      const safeRegex = { $regex: escapeRegex(search.trim()), $options: 'i' };
      query.$or = [
        { questionText: safeRegex },
        { topic: safeRegex },
        { id: safeRegex }
      ];
    }

    const safePage = toSafePositiveInt(page, 1);
    const safeLimit = toSafePositiveInt(limit, 50, 500);

    const total = await QuestionModel.countDocuments(query);
    const docs = await QuestionModel.find(query)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean();

    return {
      questions: docs.map(stripMongoMeta),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit)
      }
    };
  }

  async getQuestionById(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await QuestionModel.findOne(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  async updateQuestionInBank(id, updates) {
    if (!id || typeof id !== 'string' || !updates || typeof updates !== 'object') return null;
    const { _id, __v, ...cleanUpdates } = updates;
    const doc = await QuestionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: cleanUpdates },
      { returnDocument: 'after' }
    ).lean();
    return stripMongoMeta(doc);
  }

  async deleteQuestionFromBank(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await QuestionModel.findOneAndDelete(buildIdFilter(id)).lean();
    return stripMongoMeta(doc);
  }

  async deleteQuestionsByBatchId(batchId) {
    if (!batchId || typeof batchId !== 'string') return { deletedCount: 0 };
    const res = await QuestionModel.deleteMany({ batchId });
    return { deletedCount: res.deletedCount || 0 };
  }

  async clearQuestionBank(category = null) {
    const query = typeof category === 'string' && category.trim() && category !== 'ALL'
      ? { category: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') }
      : {};
    const res = await QuestionModel.deleteMany(query);
    return { deletedCount: res.deletedCount || 0 };
  }

  async deleteUsedQuestionsFromBank(questionIds) {
    if (!Array.isArray(questionIds) || questionIds.length === 0) return { deletedCount: 0 };
    const safeIds = questionIds.filter(id => typeof id === 'string' && id.trim());
    if (safeIds.length === 0) return { deletedCount: 0 };
    const res = await QuestionModel.deleteMany({ id: { $in: safeIds } });
    return { deletedCount: res.deletedCount || 0 };
  }

  async tagQuestionsUsedInMock(questionIds, mockId) {
    if (!Array.isArray(questionIds) || questionIds.length === 0 || !mockId || typeof mockId !== 'string') return;
    const safeIds = questionIds.filter(id => typeof id === 'string' && id.trim());
    if (safeIds.length === 0) return;
    await QuestionModel.updateMany(
      { id: { $in: safeIds } },
      { $addToSet: { usedInMockIds: mockId } }
    );
  }

  async getAllBankQuestionsForPattern(category, examType) {
    const query = { isValidated: true };
    const orConditions = [];

    if (typeof examType === 'string' && examType.trim() && examType !== 'ALL') {
      const safeTypeRegex = new RegExp(escapeRegex(examType.trim()), 'i');
      orConditions.push({ examName: { $regex: safeTypeRegex } });
      orConditions.push({ category: { $regex: safeTypeRegex } });
    }

    if (typeof category === 'string' && category.trim() && category !== 'ALL') {
      const cleanCat = category.trim();
      orConditions.push({ category: { $regex: new RegExp(`^${escapeRegex(cleanCat)}$`, 'i') } });
      orConditions.push({ subCategories: { $in: [cleanCat] } });
    }

    if (orConditions.length > 0) {
      query.$or = orConditions;
    }

    const docs = await QuestionModel.find(query).lean();
    return docs.map(stripMongoMeta);
  }

  // --- Exam Patterns (Admin-Managed Only; Zero Static Patterns) ---
  normalizePatternDoc(doc) {
    if (!doc) return null;
    const clean = stripMongoMeta(doc);
    const sections = Array.isArray(clean.sections) ? clean.sections : [];
    const firstSec = sections[0];
    const isSecTimer = clean.timerType === 'SECTIONAL' || Boolean(clean.rules?.sectionalTimer);
    const patternDuration = Math.max(0, Number(clean.durationMinutes) || 0);
    const patternCorrectMarks = Number(clean.correctMarks ?? 1);
    const patternNegativeMarks = Math.abs(Number(clean.negativeMarking ?? 0));

    const derivedSecDuration =
      Number(clean.sectionalPattern?.durationMinutes) ||
      Number(clean.rules?.sectionalDurationMinutes) ||
      (Number(firstSec?.durationMinutes) > 0 ? Number(firstSec.durationMinutes) : 0) ||
      (sections.length > 0 && patternDuration > 0 ? Math.max(1, Math.round(patternDuration / sections.length)) : 1);

    const derivedSecQs =
      Number(clean.sectionalPattern?.questionsPerTest) ||
      Number(firstSec?.questionCount) ||
      1;

    const derivedSecSubs =
      Number(clean.sectionalPattern?.subsections) ||
      Number(firstSec?.subsections) ||
      Number(clean.rules?.subsectionsPerSubject) ||
      1;

    return {
      ...clean,
      rules: {
        noSectionSwitch: clean.rules?.noSectionSwitch !== false,
        sectionalTimer: Boolean(clean.rules?.sectionalTimer ?? isSecTimer),
        sectionalDurationMinutes: Math.max(0, Number(clean.rules?.sectionalDurationMinutes || 0)),
        subsectionsPerSubject: Math.max(1, Number(clean.rules?.subsectionsPerSubject || 1))
      },
      sectionalPattern: {
        timerType: clean.sectionalPattern?.timerType === 'SECTIONAL'
          ? 'SECTIONAL'
          : clean.sectionalPattern?.timerType === 'COLLECTIVE'
          ? 'COLLECTIVE'
          : (isSecTimer ? 'SECTIONAL' : 'COLLECTIVE'),
        durationMinutes: Math.max(1, derivedSecDuration),
        questionsPerTest: Math.max(1, derivedSecQs),
        subsections: Math.max(1, derivedSecSubs),
        correctMarks:
          clean.sectionalPattern?.correctMarks !== undefined
            ? Number(clean.sectionalPattern.correctMarks)
            : patternCorrectMarks,
        negativeMarking:
          clean.sectionalPattern?.negativeMarking !== undefined
            ? Math.abs(Number(clean.sectionalPattern.negativeMarking))
            : patternNegativeMarks,
        noSectionSwitch:
          clean.sectionalPattern?.noSectionSwitch !== undefined
            ? Boolean(clean.sectionalPattern.noSectionSwitch)
            : clean.rules?.noSectionSwitch !== false
      }
    };
  }

  async getExamPatterns({ examType } = {}) {
    const query = {};
    if (typeof examType === 'string' && examType.trim() && examType !== 'ALL') {
      query.examType = examType.trim();
    }
    const docs = await ExamPatternModel.find(query).sort({ isDefault: -1, createdAt: 1 }).lean();
    return docs.map(d => this.normalizePatternDoc(d));
  }

  async getExamPatternById(id) {
    if (!id || typeof id !== 'string') return null;
    const doc = await ExamPatternModel.findOne(buildIdFilter(id)).lean();
    return this.normalizePatternDoc(doc);
  }

  async saveExamPattern(patternData) {
    if (!patternData || typeof patternData !== 'object') {
      throw new Error('Exam pattern data is required.');
    }
    const { _id, __v, ...cleanData } = patternData;
    const id = typeof cleanData.id === 'string' && cleanData.id.trim()
      ? cleanData.id.trim()
      : `pat_${crypto.randomUUID()}`;

    const doc = await ExamPatternModel.findOneAndUpdate(
      { id },
      { $set: { ...cleanData, id } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    ).lean();
    return this.normalizePatternDoc(doc);
  }

  async deleteExamPattern(id) {
    if (!id || typeof id !== 'string') return { deletedCount: 0 };
    const result = await ExamPatternModel.deleteOne(buildIdFilter(id));
    return { deletedCount: result.deletedCount || 0 };
  }

  async syncMocksWithPattern(pattern, previousPattern = null) {
    if (!pattern || typeof pattern !== 'object') return 0;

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
    // so custom patterns sharing an examType do not overwrite unrelated mocks.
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
      .select({ _id: 1, id: 1, mockType: 1, totalQuestions: 1 })
      .lean();

    if (matchingMocks.length === 0) return 0;

    const secPat = pattern.sectionalPattern || {};
    const fullCorrect = Number(pattern.correctMarks ?? 1);
    const fullNeg = Math.abs(Number(pattern.negativeMarking ?? 0));
    const secCorrect = Number(secPat.correctMarks ?? fullCorrect);
    const secNeg = Math.abs(Number(secPat.negativeMarking ?? fullNeg));
    const isFullSecTimer = pattern.timerType === 'SECTIONAL' || Boolean(pattern.rules?.sectionalTimer);
    const isSecTimer = secPat.timerType === 'SECTIONAL';
    const sectionsCount = Math.max(1, Array.isArray(pattern.sections) ? pattern.sections.length : 1);
    const fullDur = Math.max(1, Number(pattern.durationMinutes) || 1);
    const secDur = Math.max(1, Number(secPat.durationMinutes) || Math.round(fullDur / sectionsCount) || 1);
    const fullSecDur = isFullSecTimer
      ? Math.max(1, Number(pattern.rules?.sectionalDurationMinutes) || Math.round(fullDur / sectionsCount))
      : 0;

    const ops = matchingMocks.map((m) => {
      const qCount = Math.max(0, Number(m.totalQuestions || 0));
      if (m.mockType === 'SECTIONAL') {
        const expectedSecQs = Math.max(1, Number(secPat.questionsPerTest || 1));
        return {
          updateOne: {
            filter: { _id: m._id },
            update: {
              $set: {
                durationMinutes: secDur,
                totalMarks: Number(((qCount > 0 ? qCount : expectedSecQs) * secCorrect).toFixed(2)),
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
