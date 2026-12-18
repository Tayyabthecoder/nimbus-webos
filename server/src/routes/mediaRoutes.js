import { Router } from 'express';
import { getMediaStats, streamMedia, uploadMedia } from '../controllers/mediaController.js';
import { verifyMediaToken, verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { uploadSingleMedia } from '../middleware/uploadMiddleware.js';

const router = Router();

router.post('/upload', verifyToken, uploadSingleMedia, asyncHandler(uploadMedia));
router.get('/stats', verifyToken, asyncHandler(getMediaStats));
router.get('/:gridFsId', verifyMediaToken, asyncHandler(streamMedia));

export default router;
