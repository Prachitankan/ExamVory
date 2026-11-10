import mongoose from 'mongoose';
import {
  initialUsers,
  initialMocks,
  initialQuestions,
  initialReviews,
  initialStories,
  initialSubmissions,
  DSSSB_CATEGORIES
} from '../data/initialData.js';
import { UserModel } from './User.model.js';
import { PendingRegistrationModel } from './PendingRegistration.model.js';
import { AttemptModel } from './Attempt.model.js';
import { MockModel } from './Mock.model.js';
import { ReviewModel, StoryModel, SubmissionModel } from './Extra.models.js';
import { QuestionModel } from './Question.model.js';
import { ExamPatternModel } from './ExamPattern.model.js';
import { normalizeMobile } from '../utils/validators.js';
import { findRedundantMock, normalizeCanonicalUrl } from '../utils/deduplication.js';

export const DEFAULT_EXAM_PATTERNS = [
  {
    id: 'pattern_dsssb_200',
    name: 'DSSSB Combined Tier-1 (200 Questions)',
    examType: 'DSSSB',
    targetCategories: [
      'Assistant Section Officer (ASO)',
      'DASS Grade II / IV (LDC / Jr. Assistant)',
      'Patwari / Head Clerk',
      'Welfare Officer / Probation Officer'
    ],
    durationMinutes: 120,
    totalQuestions: 200,
    totalMarks: 200,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      subsectionsPerSubject: 2
    },
    sections: [
      { name: 'General Awareness', subject: 'General Awareness', questionCount: 40, subsections: 2 },
      { name: 'General Intelligence and Reasoning Ability', subject: 'General Intelligence and Reasoning Ability', questionCount: 40, subsections: 2 },
      { name: 'Arithmetical and Numerical Ability', subject: 'Arithmetical and Numerical Ability', questionCount: 40, subsections: 2 },
      { name: 'Test of Hindi Language and Comprehension', subject: 'Hindi Language and Comprehension', questionCount: 40, subsections: 2 },
      { name: 'Test of English Language and Comprehension', subject: 'English Language and Comprehension', questionCount: 40, subsections: 2 }
    ],
    isDefault: true
  },
  {
    id: 'pattern_dsssb_100',
    name: 'DSSSB Single Tier (100 Questions)',
    examType: 'DSSSB',
    targetCategories: [
      'Multi Tasking Staff (MTS)',
      'Warder / Matron (Prisons)'
    ],
    durationMinutes: 60,
    totalQuestions: 100,
    totalMarks: 100,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      subsectionsPerSubject: 1
    },
    sections: [
      { name: 'General Awareness', subject: 'General Awareness', questionCount: 20, subsections: 1 },
      { name: 'General Intelligence and Reasoning Ability', subject: 'General Intelligence and Reasoning Ability', questionCount: 20, subsections: 1 },
      { name: 'Arithmetical and Numerical Ability', subject: 'Arithmetical and Numerical Ability', questionCount: 20, subsections: 1 },
      { name: 'Test of Hindi Language and Comprehension', subject: 'Hindi Language and Comprehension', questionCount: 20, subsections: 1 },
      { name: 'Test of English Language and Comprehension', subject: 'English Language and Comprehension', questionCount: 20, subsections: 1 }
    ],
    isDefault: false
  },
  {
    id: 'pattern_sectional_drill_40',
    name: 'Sectional Mastery Drill (40 Questions)',
    examType: 'DSSSB',
    targetCategories: [],
    durationMinutes: 24,
    totalQuestions: 40,
    totalMarks: 40,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      subsectionsPerSubject: 2
    },
    sections: [
      { name: 'Single Subject Drill', subject: 'Arithmetical and Numerical Ability', questionCount: 40, subsections: 2 }
    ],
    isDefault: false
  },
  {
    id: 'pattern_sectional_drill_20',
    name: 'Speed Booster Drill (20 Questions)',
    examType: 'DSSSB',
    targetCategories: [],
    durationMinutes: 12,
    totalQuestions: 20,
    totalMarks: 20,
    negativeMarking: 0.25,
    rules: {
      noSectionSwitch: true,
      sectionalTimer: false,
      subsectionsPerSubject: 1
    },
    sections: [
      { name: 'Speed Drill', subject: 'General Intelligence and Reasoning Ability', questionCount: 20, subsections: 1 }
    ],
    isDefault: false
  },
  {
    id: 'pattern_ssc_cgl_tier1',
    name: 'SSC CGL Tier-1 Pattern (100 Questions)',
    examType: 'SSC',
    targetCategories: ['SSC CGL', 'SSC CHSL'],
    durationMinutes: 60,
    totalQuestions: 100,
    totalMarks: 200,
    negativeMarking: 0.50,
    rules: {
      noSectionSwitch: false,
      sectionalTimer: false,
      subsectionsPerSubject: 1
    },
    sections: [
      { name: 'General Intelligence and Reasoning', subject: 'General Intelligence and Reasoning Ability', questionCount: 25, subsections: 1 },
      { name: 'General Awareness', subject: 'General Awareness', questionCount: 25, subsections: 1 },
      { name: 'Quantitative Aptitude', subject: 'Arithmetical and Numerical Ability', questionCount: 25, subsections: 1 },
      { name: 'English Comprehension', subject: 'English Language and Comprehension', questionCount: 25, subsections: 1 }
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
      console.log('[MongoDataStore] Checking MongoDB collections for initialization...');

      // 1. Seed Users (ensure Admin and Candidate exist)
      const userCount = await UserModel.countDocuments();
      if (userCount === 0) {
        console.log('[MongoDataStore] Seeding initial users into MongoDB...');
        for (const u of initialUsers) {
          await UserModel.findOneAndUpdate(
            { email: u.email.toLowerCase() },
            { $setOnInsert: u },
            { upsert: true, returnDocument: 'after' }
          );
        }
      } else {
        // Ensure admin user exists in MongoDB
        const admin = await UserModel.findOne({ email: 'admin@freemockmaster.com' });
        if (!admin) {
          await UserModel.create(initialUsers[0]);
        }
      }

      // 2. Mocks collection: No hardcoded mocks seeded; populated via Admin PDF upload & publish
      const mockCount = await MockModel.countDocuments();
      console.log(`[MongoDataStore] Active mock tests in database: ${mockCount}`);

      // 3. Seed Reviews into ReviewModel
      const reviewCount = await ReviewModel.countDocuments();
      if (reviewCount === 0) {
        console.log('[MongoDataStore] Seeding initial reviews into MongoDB...');
        for (const r of initialReviews) {
          await ReviewModel.create(r);
        }
      }

      // 4. Seed Stories into StoryModel
      const storyCount = await StoryModel.countDocuments();
      if (storyCount === 0) {
        console.log('[MongoDataStore] Seeding success stories into MongoDB...');
        for (const s of initialStories) {
          await StoryModel.create(s);
        }
      }

      // 5. Seed Submissions into SubmissionModel
      const subCount = await SubmissionModel.countDocuments();
      if (subCount === 0) {
        console.log('[MongoDataStore] Seeding submissions into MongoDB...');
        for (const sub of initialSubmissions) {
          await SubmissionModel.create(sub);
        }
      }

      // 6. Seed Exam Patterns into ExamPatternModel
      const patternCount = await ExamPatternModel.countDocuments();
      if (patternCount === 0) {
        console.log('[MongoDataStore] Seeding initial exam patterns into MongoDB...');
        for (const p of DEFAULT_EXAM_PATTERNS) {
          await ExamPatternModel.findOneAndUpdate(
            { id: p.id },
            { $setOnInsert: p },
            { upsert: true }
          );
        }
      }

      this.isSeeded = true;
      console.log('✅ [MongoDataStore] MongoDB collections verified and seeded successfully.');
    } catch (err) {
      console.error('[MongoDataStore] Error during MongoDB initialization:', err);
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
  async findUserByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    const doc = await UserModel.findOne({ email: cleanEmail }).lean();
    return this.formatUserDoc(doc);
  }

  async findUserByMobile(mobile) {
    if (!mobile) return null;
    const cleanMobile = normalizeMobile(mobile);
    const doc = await UserModel.findOne({ mobile: cleanMobile }).lean();
    return this.formatUserDoc(doc);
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
      id: userData.id || `usr_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      name: userData.name,
      email: userData.email.toLowerCase().trim(),
      mobile: normalizeMobile(userData.mobile),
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

  formatUserDoc(doc) {
    if (!doc) return null;
    return {
      id: doc.id || String(doc._id),
      _id: String(doc._id),
      name: doc.name,
      email: doc.email,
      mobile: doc.mobile || '',
      passwordHash: doc.passwordHash,
      role: doc.role || 'candidate',
      targetExam: doc.targetExam || 'Assistant Section Officer (ASO)',
      avatar: doc.avatar || 'CA',
      status: doc.status || 'active',
      isEmailVerified: Boolean(doc.isEmailVerified),
      isMobileVerified: Boolean(doc.isMobileVerified),
      emailVerificationToken: doc.emailVerificationToken || null,
      emailVerificationExpiresAt: doc.emailVerificationExpiresAt || null,
      lastLoginAt: doc.lastLoginAt,
      lastLoginIp: doc.lastLoginIp,
      loginCount: doc.loginCount || 0,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }

  // --- Attempts & Streak Engine ---
  async recordAttempt(attemptData) {
    const attempt = {
      id: attemptData.id || `att_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId: attemptData.userId || 'usr_cand_1',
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
  async getMocks({ category, examYear, shift, letter, search, type } = {}) {
    const query = {};

    if (category && category !== 'ALL') {
      query.category = { $regex: new RegExp(`^${category}$`, 'i') };
    }

    if (type && type !== 'ALL') {
      if (type === 'FULL') {
        query.mockType = 'FULL';
      } else if (type === 'SECTIONAL') {
        query.mockType = 'SECTIONAL';
      } else if (type === 'SOLVED') {
        query.isSolved = true;
      }
    }

    if (examYear && examYear !== 'ALL') {
      query.examYear = Number(examYear);
    }

    if (shift && shift !== 'ALL') {
      query.$or = [
        { shift: { $regex: shift, $options: 'i' } },
        { shiftTiming: shift }
      ];
    }

    if (search && search.trim()) {
      const q = search.trim();
      const searchRegex = { $regex: q, $options: 'i' };
      query.$or = [
        { title: searchRegex },
        { category: searchRegex }
      ];
    }

    const docs = await MockModel.find(query).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  async getMockById(id) {
    const doc = await MockModel.findOne({ id }).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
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
    return { ...doc, id: doc.id || String(doc._id) };
  }

  async createMock(mockData, questions = []) {
    const fullData = {
      ...mockData,
      id: mockData.id || `mock_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      questions: (questions && questions.length > 0) ? questions : (mockData.questions || [])
    };
    return await this.saveMock(fullData);
  }

  async deleteMock(id) {
    if (!id) return false;
    await MockModel.deleteMany({
      $or: [{ id }, { parentMockId: id }]
    });
    await AttemptModel.deleteMany({
      $or: [{ mockId: id }]
    });
    return true;
  }

  async deleteAllMocks() {
    await MockModel.deleteMany({});
    await AttemptModel.deleteMany({});
    return true;
  }

  async getQuestionsByMockId(mockId) {
    const mock = await this.getMockById(mockId);
    if (!mock) return [];
    if (mock.questions && mock.questions.length > 0) {
      return mock.questions;
    }
    const generated = this.generateQuestionsForMock(mock);
    await MockModel.updateOne({ id: mockId }, { $set: { questions: generated } });
    return generated;
  }

  generateQuestionsForMock(mock) {
    const questions = [];
    const sections = mock.sections && mock.sections.length > 0
      ? mock.sections
      : (mock.mockType === 'SECTIONAL' ? ["Part 1 (Section A)", "Part 2 (Section B)"] : ["General Awareness", "General Intelligence & Reasoning", "Arithmetical & Numerical Ability", "Test of Hindi Language", "Test of English Language"]);
    const qPerSection = mock.mockType === 'SECTIONAL' ? 20 : (mock.totalQuestions ? Math.ceil(mock.totalQuestions / sections.length) : 20);

    const pool = [
      {
        enText: "Under which Article of the Constitution does the National Capital Territory of Delhi have special legislative provisions?",
        hiText: "संविधान के किस अनुच्छेद के तहत राष्ट्रीय राजधानी क्षेत्र दिल्ली के पास विशेष विधायी प्रावधान हैं?",
        enOpts: ["Article 239AA", "Article 239AB", "Article 243Z", "Article 371A"],
        hiOpts: ["अनुच्छेद 239AA", "अनुच्छेद 239AB", "अनुच्छेद 243Z", "अनुच्छेद 371A"],
        correct: 0,
        enExp: "Article 239AA confers special status to the National Capital Territory of Delhi.",
        hiExp: "अनुच्छेद 239AA दिल्ली को विशेष दर्जा प्रदान करता है।"
      },
      {
        enText: "Select the related letter cluster: BCD : GHI :: JKL : ?",
        hiText: "संबंधित अक्षर समूह का चयन करें: BCD : GHI :: JKL : ?",
        enOpts: ["OPQ", "PQR", "QRS", "MNO"],
        hiOpts: ["OPQ", "PQR", "QRS", "MNO"],
        correct: 0,
        enExp: "Each letter is shifted by +5 positions: J+5=O, K+5=P, L+5=Q.",
        hiExp: "प्रत्येक अक्षर +5 स्थान आगे बढ़ता है: J+5=O, K+5=P, L+5=Q।"
      },
      {
        enText: "If 15 workers complete a project in 12 days working 8 hours daily, in how many days can 20 workers complete it working 6 hours daily?",
        hiText: "यदि 15 श्रमिक प्रतिदिन 8 घंटे काम करके 12 दिनों में एक कार्य पूरा करते हैं, तो 20 श्रमिक प्रतिदिन 6 घंटे काम करके उसे कितने दिनों में पूरा करेंगे?",
        enOpts: ["12 days", "15 days", "18 days", "10 days"],
        hiOpts: ["12 दिन", "15 दिन", "18 दिन", "10 दिन"],
        correct: 0,
        enExp: "Using M1*D1*H1 = M2*D2*H2 => 15*12*8 = 20*D2*6 => D2 = 12.",
        hiExp: "M1*D1*H1 = M2*D2*H2 सूत्र से: 15*12*8 = 20*D2*6 => D2 = 12 दिन।"
      },
      {
        enText: "Choose the correct Sandhi-Vichhed for 'सदाचार':",
        hiText: "'सदाचार' शब्द का सही संधि-विच्छेद कौन-सा है?",
        enOpts: ["सत् + आचार", "सदा + चार", "सद + आचार", "सत + चार"],
        hiOpts: ["सत् + आचार", "सदा + चार", "सद + आचार", "सत + चार"],
        correct: 0,
        enExp: "'सदाचार' = सत् + आचार (व्यंजन संधि नियम)।",
        hiExp: "'सदाचार' = सत् + आचार (व्यंजन संधि)।"
      },
      {
        enText: "Choose the antonym of the word 'EPHEMERAL':",
        hiText: "'EPHEMERAL' (अल्पकालिक) शब्द का विलोम शब्द चुनें:",
        enOpts: ["Permanent", "Transient", "Fleeting", "Short-lived"],
        hiOpts: ["Permanent (स्थायी)", "Transient (क्षणभंगुर)", "Fleeting (अस्थायी)", "Short-lived (अल्पजीवी)"],
        correct: 0,
        enExp: "'Ephemeral' means short-lived. Its antonym is 'Permanent'.",
        hiExp: "'Ephemeral' का विलोम 'Permanent' (स्थायी) है।"
      }
    ];

    let globalQNum = 1;
    sections.forEach((secName, secIdx) => {
      for (let i = 0; i < qPerSection; i++) {
        const template = pool[(secIdx * qPerSection + i) % pool.length];
        questions.push({
          id: `q_${mock.id}_${globalQNum}`,
          section: secName,
          questionNumber: globalQNum,
          en: {
            text: `[${secName} Q${i + 1}] ${template.enText}`,
            options: template.enOpts,
            explanation: template.enExp
          },
          hi: {
            text: `[${secName} प्रश्न ${i + 1}] ${template.hiText}`,
            options: template.hiOpts,
            explanation: template.hiExp
          },
          correctOptionIndex: template.correct,
          marks: 1,
          negativeMarks: 0.25
        });
        globalQNum++;
      }
    });

    return questions;
  }

  async incrementMockAttempts(id, isFull = true) {
    const update = isFull ? { $inc: { attemptsFull: 1 } } : { $inc: { attemptsSectional: 1 } };
    await MockModel.updateOne({ id }, update);
  }

  async createMock(mockData, questions = []) {
    const newMock = {
      id: `mock-${Date.now()}`,
      attemptsFull: 0,
      attemptsSectional: 0,
      isSolved: true,
      questions: questions || [],
      ...mockData
    };
    const doc = await MockModel.create(newMock);
    return { ...doc.toObject(), id: newMock.id };
  }

  // --- Reviews ---
  async getReviews({ sort = 'newest' } = {}) {
    const sortOption = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
    const list = await ReviewModel.find({}).sort(sortOption).lean();

    const total = list.length;
    const sum = list.reduce((acc, curr) => acc + (curr.rating || 0), 0);
    const average = total > 0 ? (sum / total).toFixed(1) : 5.0;

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    list.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      breakdown[star] = (breakdown[star] || 0) + 1;
    });

    return {
      reviews: list.map(r => ({ ...r, id: r.id || String(r._id) })),
      metrics: {
        totalReviews: total,
        averageRating: Number(average),
        breakdown
      }
    };
  }

  async createReview(reviewData) {
    const newReview = {
      id: `rev_${Date.now()}`,
      ...reviewData
    };
    const doc = await ReviewModel.create(newReview);
    return { ...doc.toObject(), id: newReview.id };
  }

  // --- Stories ---
  async getStories() {
    const docs = await StoryModel.find({}).sort({ createdAt: -1 }).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  async createStory(storyData) {
    const newStory = {
      id: `story_${Date.now()}`,
      avatar: (storyData.candidateName || 'Candidate').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
      ...storyData
    };
    const doc = await StoryModel.create(newStory);
    return { ...doc.toObject(), id: newStory.id };
  }

  async deleteStory(id) {
    const doc = await StoryModel.findOneAndDelete(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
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
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  async getSubmissionById(id) {
    const doc = await SubmissionModel.findOne(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async createSubmission(submissionData) {
    const sub = {
      id: `sub_${Date.now()}`,
      status: 'Pending Review',
      ...submissionData
    };
    const doc = await SubmissionModel.create(sub);
    return { ...doc.toObject(), id: sub.id };
  }

  async updateSubmission(id, updateData) {
    const doc = await SubmissionModel.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updateData },
      { returnDocument: 'after' }
    ).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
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

  async tagQuestionsUsedInMock(questionIds, mockId) {
    if (!Array.isArray(questionIds) || questionIds.length === 0 || !mockId) return;
    await QuestionModel.updateMany(
      { id: { $in: questionIds } },
      { $addToSet: { usedInMockIds: mockId } }
    );
  }

  async getAllBankQuestionsForPattern(category) {
    const query = { isValidated: true };
    if (category && category !== 'ALL') {
      query.$or = [
        { category: { $regex: new RegExp(`^${category}$`, 'i') } },
        { category: /dsssb/i }
      ];
    }
    const docs = await QuestionModel.find(query).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  // --- Exam Patterns ---
  async getExamPatterns({ examType } = {}) {
    const query = {};
    if (examType && examType !== 'ALL') query.examType = examType;
    const docs = await ExamPatternModel.find(query).sort({ isDefault: -1, createdAt: 1 }).lean();
    return docs.map(d => ({ ...d, id: d.id || String(d._id) }));
  }

  async getExamPatternById(id) {
    const doc = await ExamPatternModel.findOne(buildIdFilter(id)).lean();
    return doc ? { ...doc, id: doc.id || String(doc._id) } : null;
  }

  async saveExamPattern(patternData) {
    const id = patternData.id || `pat_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const doc = await ExamPatternModel.findOneAndUpdate(
      { id },
      { $set: { ...patternData, id } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    return { ...doc, id: doc.id || String(doc._id) };
  }
}

export const db = new MongoDataStore();
export default db;
