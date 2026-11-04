import mongoose from 'mongoose';

const AttemptSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },
    userId: {
      type: String,
      required: true,
      index: true
    },
    userEmail: {
      type: String,
      lowercase: true,
      trim: true
    },
    userName: {
      type: String,
      trim: true
    },
    mockId: {
      type: String,
      required: true,
      index: true
    },
    mockTitle: {
      type: String,
      required: true
    },
    examCategory: {
      type: String,
      default: 'General'
    },
    mockType: {
      type: String,
      enum: ['FULL', 'SECTIONAL'],
      default: 'FULL'
    },
    score: {
      type: Number,
      required: true,
      default: 0
    },
    maxScore: {
      type: Number,
      default: 200
    },
    accuracy: {
      type: Number,
      default: 0
    },
    percentile: {
      type: Number,
      default: 50
    },
    rank: {
      type: Number,
      default: 1
    },
    totalCandidates: {
      type: Number,
      default: 1
    },
    totalQuestions: {
      type: Number,
      default: 100
    },
    correctAnswers: {
      type: Number,
      default: 0
    },
    wrongAnswers: {
      type: Number,
      default: 0
    },
    unattempted: {
      type: Number,
      default: 0
    },
    timeTakenSeconds: {
      type: Number,
      default: 0
    },
    sectionScores: [
      {
        section: String,
        score: Number,
        correct: Number,
        wrong: Number,
        unattempted: Number,
        timeSpent: Number
      }
    ],
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    attemptedAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

AttemptSchema.index({ userId: 1, attemptedAt: -1 });
AttemptSchema.index({ mockId: 1, score: -1 });

export const AttemptModel = mongoose.models.Attempt || mongoose.model('Attempt', AttemptSchema);
export default AttemptModel;
