import mongoose from 'mongoose';

const fsNodeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    type: {
      type: String,
      enum: ['folder', 'file'],
      required: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FsNode',
      default: null,
    },
    mimeType: {
      type: String,
      default: 'inode/directory',
    },
    extension: {
      type: String,
      default: '',
      lowercase: true,
    },
    size: {
      type: Number,
      default: 0,
    },
    content: {
      type: String,
      default: '',
    },
    gridFsId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    isTrashed: {
      type: Boolean,
      default: false,
    },
    trashedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

fsNodeSchema.index({ userId: 1, parentId: 1, isTrashed: 1 });

const FsNode = mongoose.model('FsNode', fsNodeSchema);
export default FsNode;
