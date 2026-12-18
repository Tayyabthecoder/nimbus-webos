import mongoose from 'mongoose';

export const PLAN_QUOTA_BYTES = {
  guest: 25 * 1024 * 1024, // 25 MB
  free: 100 * 1024 * 1024, // 100 MB
  pro: 2 * 1024 * 1024 * 1024, // 2 GB
};

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 32,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'guest'],
      default: 'user',
    },
    plan: {
      type: String,
      enum: ['guest', 'free', 'pro'],
      default: 'free',
    },
    storageLimitBytes: {
      type: Number,
      default: PLAN_QUOTA_BYTES.free,
    },
    avatar: {
      type: String,
      default: 'aurora',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Automatically clean up expired guest accounts in MongoDB
userSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const User = mongoose.model('User', userSchema);
export default User;
