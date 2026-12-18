import { Router } from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import AuditLog from '../models/AuditLog.js';

const router = Router();

router.get(
  '/',
  verifyToken,
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const logs = await AuditLog.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit);
    res.json({ logs });
  })
);

export default router;
