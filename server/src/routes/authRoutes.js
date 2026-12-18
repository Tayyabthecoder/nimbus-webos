import { Router } from 'express';
import {
  changePassword,
  getMe,
  guestLogin,
  login,
  register,
  verifyPassword,
} from '../controllers/authController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const unlockLimiter = createRateLimiter({ windowMs: 60_000, max: 15 });

router.post('/register', authLimiter, asyncHandler(register));
router.post('/login', authLimiter, asyncHandler(login));
router.post('/guest', authLimiter, asyncHandler(guestLogin));
router.get('/me', verifyToken, asyncHandler(getMe));
router.post('/verify-password', verifyToken, unlockLimiter, asyncHandler(verifyPassword));
router.post('/change-password', verifyToken, authLimiter, asyncHandler(changePassword));

export default router;
