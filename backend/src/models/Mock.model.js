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
        timerMinutes: 120
      }
    },
    isSolved: {
      type: Boolean,
      default: true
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
