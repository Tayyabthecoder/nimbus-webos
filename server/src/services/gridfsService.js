import mongoose from 'mongoose';
import { getGridFSBucket } from '../config/db.js';

/**
 * Clone an existing GridFS binary file to a new GridFS document so copied VFS nodes are independent.
 */
export async function cloneGridFsFile(sourceGridFsId, filename, metadata = {}) {
  if (!sourceGridFsId) return null;
  const bucket = getGridFSBucket();
  const sourceId =
    typeof sourceGridFsId === 'string'
      ? new mongoose.Types.ObjectId(sourceGridFsId)
      : sourceGridFsId;

  const files = await bucket.find({ _id: sourceId }).toArray();
  if (!files || files.length === 0) {
    return null;
  }

  const sourceDoc = files[0];
  return new Promise((resolve, reject) => {
    const downloadStream = bucket.openDownloadStream(sourceId);
    const uploadStream = bucket.openUploadStream(filename || sourceDoc.filename, {
      contentType: sourceDoc.contentType || 'application/octet-stream',
      metadata: {
        ...(sourceDoc.metadata || {}),
        ...metadata,
      },
    });

    downloadStream.on('error', reject);
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id));
    downloadStream.pipe(uploadStream);
  });
}

/**
 * Stream a GridFS binary file to an Express response with HTTP 206 Partial Content range support.
 */
export async function streamGridFsToResponse(gridFsId, fallbackMimeType, req, res) {
  const bucket = getGridFSBucket();
  const objectId =
    typeof gridFsId === 'string' ? new mongoose.Types.ObjectId(gridFsId) : gridFsId;

  const files = await bucket.find({ _id: objectId }).toArray();
  if (!files || files.length === 0) {
    return res.status(404).json({ message: 'Binary stream missing in GridFS' });
  }

  const fileDoc = files[0];
  const fileSize = fileDoc.length;
  const contentType = fallbackMimeType || fileDoc.contentType || 'application/octet-stream';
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

/**
 * Delete a binary file from GridFS safely (ignores missing files so VFS cleanup never stalls).
 */
export async function deleteGridFsFile(gridFsId) {
  if (!gridFsId) return;
  try {
    const bucket = getGridFSBucket();
    const objectId =
      typeof gridFsId === 'string' ? new mongoose.Types.ObjectId(gridFsId) : gridFsId;
    await bucket.delete(objectId);
  } catch (err) {
    if (!/FileNotFound/i.test(err.message)) {
      console.warn('[GridFS] Failed to delete file:', err.message);
    }
  }
}
