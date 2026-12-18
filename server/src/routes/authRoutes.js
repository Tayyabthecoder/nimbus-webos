import { Router } from 'express';
import {
  getMe,
  guestLogin,
  login,
  register,
} from '../controllers/authController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.post('/guest', asyncHandler(guestLogin));
router.get('/me', verifyToken, asyncHandler(getMe));

export default router;
