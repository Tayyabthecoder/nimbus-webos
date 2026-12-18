import { Router } from 'express';
import {
  createShareLink,
  getPublicShare,
  listShareLinks,
  revokeShareLink,
  streamPublicShare,
} from '../controllers/shareController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.get('/public/:token', asyncHandler(getPublicShare));
router.get('/public/:token/stream', asyncHandler(streamPublicShare));

router.post('/', verifyToken, asyncHandler(createShareLink));
router.get('/', verifyToken, asyncHandler(listShareLinks));
router.delete('/:id', verifyToken, asyncHandler(revokeShareLink));

export default router;
