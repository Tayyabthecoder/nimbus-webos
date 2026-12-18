import mongoose from 'mongoose';

const shareLinkSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    nodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FsNode',
      required: true,
      index: true,
    },
    permission: {
      type: String,
      enum: ['view', 'download'],
      default: 'download',
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    accessCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const ShareLink = mongoose.model('ShareLink', shareLinkSchema);
export default ShareLink;
