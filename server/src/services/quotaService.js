import FsNode from '../models/FsNode.js';
import { PLAN_QUOTA_BYTES } from '../models/User.js';

/**
 * Resolve the effective storage quota in bytes for a user document.
 */
export function getUserQuotaLimit(user) {
  if (typeof user?.storageLimitBytes === 'number' && user.storageLimitBytes > 0) {
    return user.storageLimitBytes;
  }
  if (user?.role === 'guest') return PLAN_QUOTA_BYTES.guest;
  return PLAN_QUOTA_BYTES[user?.plan] || PLAN_QUOTA_BYTES.free;
}

/**
 * Calculate total bytes currently consumed across all file nodes (active + trashed) for a user.
 */
export async function getUserUsedBytes(userId) {
  const result = await FsNode.aggregate([
    { $match: { userId, type: 'file' } },
    { $group: { _id: null, totalBytes: { $sum: '$size' } } },
  ]);
  return result[0]?.totalBytes || 0;
}

/**
 * Throw a 413 error if adding `additionalBytes` would exceed the user's storage quota.
 */
export async function assertWithinQuota(user, additionalBytes) {
  if (!additionalBytes || additionalBytes <= 0) return;

  const limitBytes = getUserQuotaLimit(user);
  const usedBytes = await getUserUsedBytes(user._id);

  if (usedBytes + additionalBytes > limitBytes) {
    const usedMB = (usedBytes / (1024 * 1024)).toFixed(2);
    const limitMB = (limitBytes / (1024 * 1024)).toFixed(0);
    const err = new Error(
      `Storage quota exceeded (${usedMB} MB / ${limitMB} MB used). Free up space or empty Trash.`
    );
    err.statusCode = 413;
    throw err;
  }
}
