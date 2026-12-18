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
