import mongoose from 'mongoose';

const SectionConfigSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    subject: { type: String, required: true },
    questionCount: { type: Number, required: true },
    subsections: { type: Number, default: 1 } // e.g. 2 means two sequential 20-Q subsections
  },
  { _id: false }
);

const ExamPatternSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    name: {
      type: String,
      required: true
    },
    examType: {
      type: String,
      default: 'DSSSB',
      index: true
    },
    targetCategories: {
      type: [String],
      default: [] // empty means applicable to all or general
    },
    durationMinutes: {
      type: Number,
      default: 120
    },
    totalQuestions: {
      type: Number,
      required: true
    },
    totalMarks: {
      type: Number,
      default: 200
    },
    negativeMarking: {
      type: Number,
      default: 0.25
    },
    rules: {
      noSectionSwitch: { type: Boolean, default: true },
      sectionalTimer: { type: Boolean, default: false },
      subsectionsPerSubject: { type: Number, default: 2 }
    },
    sections: [SectionConfigSchema],
    isDefault: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

export const ExamPatternModel = mongoose.models.ExamPattern || mongoose.model('ExamPattern', ExamPatternSchema);
export default ExamPatternModel;
