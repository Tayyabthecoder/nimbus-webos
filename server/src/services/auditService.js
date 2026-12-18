import AuditLog from '../models/AuditLog.js';

/**
 * Record an audit/activity log entry without blocking the primary request flow.
 */
export async function logAudit({
  userId,
  action,
  targetType = 'system',
  targetId = null,
  summary,
  req = null,
}) {
  if (!userId || !action || !summary) return;
  try {
    const ip = req ? req.ip || req.socket?.remoteAddress || '' : '';
    await AuditLog.create({
      userId,
      action,
      targetType,
      targetId: targetId ? String(targetId) : null,
      summary,
      ip,
    });
  } catch (err) {
    console.warn('[Audit] Failed to record audit entry:', err.message);
  }
}
