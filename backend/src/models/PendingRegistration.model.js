import mongoose from 'mongoose';

const PendingRegistrationSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    mobile: {
      type: String,
      required: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    targetExam: {
      type: String,
      default: 'Assistant Section Officer (ASO)'
    },
    avatar: {
      type: String,
      default: 'CA'
    },
    registeredIp: {
      type: String,
      default: '127.0.0.1'
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 } // TTL index automatically deletes expired pending documents
    }
  },
  {
    timestamps: true
  }
);

export const PendingRegistrationModel =
  mongoose.models.PendingRegistration ||
  mongoose.model('PendingRegistration', PendingRegistrationSchema);

export default PendingRegistrationModel;
