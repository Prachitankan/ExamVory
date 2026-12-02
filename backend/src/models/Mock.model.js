import mongoose from 'mongoose';

const MockSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    title: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true,
      index: true
    },
    exam: {
      type: String,
      default: 'DSSSB',
      index: true
    },
    examYear: {
      type: Number,
      default: 2024
    },
    examDate: {
      type: String,
      default: ''
    },
    shift: {
      type: String,
      default: 'Shift 1'
    },
    shiftTiming: {
      type: String,
      default: 'Morning'
    },
    durationMinutes: {
      type: Number,
      default: 120
    },
    totalQuestions: {
      type: Number,
      default: 200
    },
    totalMarks: {
      type: Number,
      default: 200
    },
    mockType: {
      type: String,
      enum: ['FULL', 'SECTIONAL'],
      default: 'FULL'
    },
    parentMockId: {
      type: String,
      default: null,
      index: true
    },
    fileHash: {
      type: String,
      default: null,
      index: true
    },
    sourceUrl: {
      type: String,
      default: null,
      index: true
    },
    slotKey: {
      type: String,
      default: null,
      index: true
    },
    questionSignatures: {
      type: [String],
      default: []
    },
    rules: {
      type: Object,
      default: {
        noSectionSwitch: true,
        sectionalTimer: false,
        timerMinutes: 120,
        sectionalDurationMinutes: 0
      }
    },
    markingScheme: {
      type: Object,
      default: {
        correct: 1,
        incorrect: -0.25
      }
    },
    isPYQ: {
      type: Boolean,
      default: false,
      index: true
    },
    targetCategories: {
      type: [String],
      default: []
    },
    isSolved: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['PENDING_REVIEW', 'PUBLISHED', 'REJECTED'],
      default: 'PUBLISHED',
      index: true
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true
    },
    isLive: {
      type: Boolean,
      default: true
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    verifiedBy: {
      type: String,
      default: null
    },
    sourceType: {
      type: String,
      default: 'MANUAL'
    },
    batchId: {
      type: String,
      default: null,
      index: true
    },
    description: {
      type: String,
      default: ''
    },
    sections: {
      type: [String],
      default: []
    },
    attemptsFull: {
      type: Number,
      default: 0
    },
    attemptsSectional: {
      type: Number,
      default: 0
    },
    questions: {
      type: Array,
      default: []
    }
  },
  {
    timestamps: true
  }
);

export const MockModel = mongoose.models.Mock || mongoose.model('Mock', MockSchema);
export default MockModel;
