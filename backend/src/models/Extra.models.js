import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    userName: { type: String, required: true },
    userRole: { type: String, default: 'Candidate' },
    examCategory: { type: String, default: 'General' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    dateFormatted: { type: String, default: 'Today' },
    isRealFeedback: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const ReviewModel = mongoose.models.Review || mongoose.model('Review', ReviewSchema);

const StorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    candidateName: { type: String, required: true },
    examName: { type: String, default: 'DSSSB Assistant Section Officer (ASO)' },
    postName: { type: String, default: 'Assistant Section Officer (ASO)' },
    rank: { type: String, default: 'AIR 14 (UR)' },
    score: { type: String, default: '164.50 / 200' },
    year: { type: String, default: '2025-2026' },
    avatar: { type: String, default: 'CA' },
    strategy: { type: String, default: '' },
    keyAdvice: { type: [String], default: [] }
  },
  { timestamps: true }
);

export const StoryModel = mongoose.models.Story || mongoose.model('Story', StorySchema);

const SubmissionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    examTitle: { type: String, default: 'DSSSB Exam Paper' },
    examName: { type: String, default: 'DSSSB Exam Paper' },
    submissionType: { type: String, enum: ['URL', 'PDF'], default: 'URL' },
    paperUrl: { type: String, default: '' },
    answerKeyUrl: { type: String, default: '' },
    originalFileName: { type: String, default: '' },
    storedFileName: { type: String, default: '' },
    fileSizeBytes: { type: Number, default: 0 },
    fileMimeType: { type: String, default: '' },
    fileHash: { type: String, default: '' },
    examGroup: { type: String, default: '' },
    category: { type: String, default: 'General' },
    examYear: { type: String, default: '2025' },
    postCode: { type: String, default: '801/24' },
    shift: { type: String, default: 'Shift 1' },
    submittedBy: { type: String, default: 'Anonymous Aspirant' },
    status: { type: String, default: 'Pending Review' },
    notes: { type: String, default: '' },
    questionOverrides: { type: mongoose.Schema.Types.Mixed, default: {} },
    generatedMockIds: { type: [String], default: [] },
    approvedAt: { type: Date },
    rejectedAt: { type: Date }
  },
  { timestamps: true }
);

export const SubmissionModel = mongoose.models.Submission || mongoose.model('Submission', SubmissionSchema);
