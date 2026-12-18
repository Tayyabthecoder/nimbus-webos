import mongoose from 'mongoose';
import { getGridFSBucket } from '../config/db.js';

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
