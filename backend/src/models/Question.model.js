import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    questionText: {
      type: String,
      required: true
    },
    passage: {
      type: String,
      default: null
    },
    options: [
      {
        key: { type: String, required: true },
        text: { type: String, required: true }
      }
    ],
    correctAnswer: {
      type: String,
      default: 'A'
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      default: 0
    },
    answerStatus: {
      type: String,
      enum: ['confirmed', 'missing', 'uncertain', 'pending_review'],
      default: 'confirmed',
      index: true
    },
    subject: {
      type: String,
      required: true,
      index: true
    },
    topic: {
      type: String,
      default: 'General'
    },
    difficulty: {
      type: String,
      enum: ['easy', 'moderate', 'hard'],
      default: 'moderate'
    },
    examName: {
      type: String,
      default: 'DSSSB Combined Exam'
    },
    category: {
      type: String,
      required: true,
      index: true
    },
    confidence: {
      type: Number,
      default: 1.0
    },
    marks: {
      type: Number,
      default: 1
    },
    negativeMarks: {
      type: Number,
      default: 0.25
    },
    source: {
      filename: { type: String, default: '' },
      page: { type: Number, default: 1 },
      url: { type: String, default: '' },
      uploadedAt: { type: Date, default: Date.now }
    },
    isValidated: {
      type: Boolean,
      default: true,
      index: true
    },
    usedInMockIds: {
      type: [String],
      default: [],
      index: true
    },
    batchId: {
      type: String,
      default: null,
      index: true
    },
    subCategories: {
      type: [String],
      default: []
    },
    isPYQ: {
      type: Boolean,
      default: false,
      index: true
    },
    examYear: {
      type: Number,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Text index for question search
QuestionSchema.index({ questionText: 'text', topic: 'text' });

export const QuestionModel = mongoose.models.Question || mongoose.model('Question', QuestionSchema);
export default QuestionModel;
