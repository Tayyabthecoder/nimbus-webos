import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';
import FsNode from '../models/FsNode.js';
import Setting from '../models/Setting.js';
import ShareLink from '../models/ShareLink.js';
import User from '../models/User.js';
import { deleteGridFsFile } from './gridfsService.js';

let cleanupTimer = null;

/**
 * Delete FsNodes, Settings, and GridFS binaries whose owning User no longer exists (e.g. expired Guest TTL).
 */
export async function cleanupOrphanedGuestData() {
  if (mongoose.connection.readyState !== 1) return { removedNodes: 0, removedSettings: 0 };

  const existingUserIds = await User.distinct('_id');

  const orphanMediaNodes = await FsNode.find({
    userId: { $nin: existingUserIds },
    gridFsId: { $ne: null },
  }).select('gridFsId');

  for (const node of orphanMediaNodes) {
    await deleteGridFsFile(node.gridFsId);
  }

  const nodeRes = await FsNode.deleteMany({ userId: { $nin: existingUserIds } });
  const settingRes = await Setting.deleteMany({ userId: { $nin: existingUserIds } });
  await ShareLink.deleteMany({ userId: { $nin: existingUserIds } });
  await AuditLog.deleteMany({ userId: { $nin: existingUserIds } });

  if (nodeRes.deletedCount > 0 || settingRes.deletedCount > 0) {
    console.log(
      `[Cleanup] Purged ${nodeRes.deletedCount} orphan VFS nodes and ${settingRes.deletedCount} settings`
    );
  }

  return {
    removedNodes: nodeRes.deletedCount || 0,
    removedSettings: settingRes.deletedCount || 0,
  };
}

/**
 * Schedule periodic orphan cleanup after database connection is active.
 */
export function startCleanupScheduler(intervalMs = 60 * 60 * 1000) {
  if (cleanupTimer) return;

  cleanupOrphanedGuestData().catch((err) => {
    console.warn('[Cleanup] Initial orphan sweep failed:', err.message);
  });

  cleanupTimer = setInterval(() => {
    cleanupOrphanedGuestData().catch((err) => {
      console.warn('[Cleanup] Scheduled orphan sweep failed:', err.message);
    });
  }, intervalMs);

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }
}
