import mongoose from 'mongoose';
import path from 'path';
import { Readable } from 'stream';
import { getGridFSBucket } from '../config/db.js';
import FsNode from '../models/FsNode.js';
import { assertWithinQuota, getUserQuotaLimit } from '../services/quotaService.js';

async function resolveUniqueFilename(userId, parentId, originalName) {
  const ext = path.extname(originalName);
  const base = ext ? originalName.slice(0, -ext.length) : originalName;
  let candidate = originalName;
  let counter = 1;

  while (
    await FsNode.exists({
      userId,
      parentId: parentId || null,
      name: candidate,
      isTrashed: false,
    })
  ) {
    candidate = `${base} (${counter})${ext}`;
    counter += 1;
  }

  return candidate;
}

/**
 * POST /api/media/upload
 * Streams multipart file into MongoDB GridFSBucket("media") and creates a linked FsNode.
 */
export async function uploadMedia(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: 'No file provided in "file" field' });
  }

  await assertWithinQuota(req.user, req.file.size);

  let resolvedParentId = null;
  if (req.body.parentId) {
    if (!mongoose.Types.ObjectId.isValid(req.body.parentId)) {
      return res.status(400).json({ message: 'Invalid parentId' });
    }
    const folder = await FsNode.findOne({
      _id: req.body.parentId,
      userId: req.user._id,
      type: 'folder',
    });
    if (!folder) {
      return res.status(404).json({ message: 'Target folder not found' });
    }
    resolvedParentId = folder._id;
  } else {
    const mediaFolder = await FsNode.findOne({
      userId: req.user._id,
      parentId: null,
      name: 'Media',
      type: 'folder',
    });
    if (mediaFolder) resolvedParentId = mediaFolder._id;
  }

  const bucket = getGridFSBucket();
  const safeName = await resolveUniqueFilename(
    req.user._id,
    resolvedParentId,
    req.file.originalname.trim()
  );
  const extension = path.extname(safeName).toLowerCase();
  const mimeType = req.file.mimetype || 'application/octet-stream';

  const gridFsId = await new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(safeName, {
      contentType: mimeType,
      metadata: {
        userId: String(req.user._id),
        originalName: req.file.originalname,
      },
    });

    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id));

    Readable.from(req.file.buffer).pipe(uploadStream);
  });

  const node = await FsNode.create({
    userId: req.user._id,
    name: safeName,
    type: 'file',
    parentId: resolvedParentId,
    mimeType,
    extension,
    size: req.file.size,
    content: '',
    gridFsId,
  });

  res.status(201).json({ node });
}

/**
 * GET /api/media/stats
 */
export async function getMediaStats(req, res) {
  const nodes = await FsNode.find({ userId: req.user._id, type: 'file' }).select(
    'size gridFsId isTrashed'
  );

  let totalBytes = 0;
  let mediaBytes = 0;
  let mediaCount = 0;

  for (const n of nodes) {
    totalBytes += n.size || 0;
    if (n.gridFsId) {
      mediaCount += 1;
      mediaBytes += n.size || 0;
    }
  }

  res.json({
    stats: {
      totalBytes,
      mediaBytes,
      mediaCount,
      totalFiles: nodes.length,
      storageLimitBytes: getUserQuotaLimit(req.user),
      plan: req.user.plan || (req.user.role === 'guest' ? 'guest' : 'free'),
    },
  });
}

/**
 * GET /api/media/:gridFsId
 * Streams file from GridFS with HTTP 206 Partial Content Range support for audio/video scrubbing.
 */
export async function streamMedia(req, res) {
  const { gridFsId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(gridFsId)) {
    return res.status(400).json({ message: 'Invalid media ID' });
  }

  const objectId = new mongoose.Types.ObjectId(gridFsId);
  const ownerNode = await FsNode.findOne({
    userId: req.user._id,
    gridFsId: objectId,
  });

  if (!ownerNode) {
    return res.status(404).json({ message: 'Media file not found or access denied' });
  }

  const bucket = getGridFSBucket();
  const files = await bucket.find({ _id: objectId }).toArray();
  if (!files || files.length === 0) {
    return res.status(404).json({ message: 'Binary stream missing in GridFS' });
  }

  const fileDoc = files[0];
  const fileSize = fileDoc.length;
  const contentType = ownerNode.mimeType || fileDoc.contentType || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

    if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
      res.status(416).set('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600',
    });

    const downloadStream = bucket.openDownloadStream(objectId, {
      start,
      end: end + 1,
    });
    downloadStream.on('error', () => res.end());
    downloadStream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=3600',
    });

    const downloadStream = bucket.openDownloadStream(objectId);
    downloadStream.on('error', () => res.end());
    downloadStream.pipe(res);
  }
}
