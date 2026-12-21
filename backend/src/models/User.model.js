import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Candidate name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address']
    },
    mobile: {
      type: String,
      required: [
        function () {
          return this.role !== 'admin';
        },
        'Mobile number is required'
      ],
      unique: true,
      sparse: true,
      trim: true,
      set: (v) => (v && String(v).trim() ? String(v).trim() : undefined),
      match: [/^(?:\+91|91)?[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required']
    },
    role: {
      type: String,
      enum: ['candidate', 'admin'],
      default: 'candidate'
    },
    targetExam: {
      type: String,
      default: 'Assistant Section Officer (ASO)'
    },
    avatar: {
      type: String,
      default: 'CA'
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'pending_verification'],
      default: 'active'
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    isMobileVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationToken: {
      type: String,
      default: null,
      index: true
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null
    },
    lastLoginAt: {
      type: Date,
      default: null
    },
    lastLoginIp: {
      type: String,
      default: null
    },
    loginCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Indexes (email and mobile are indexed by unique: true)
UserSchema.index({ role: 1 });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export default UserModel;
