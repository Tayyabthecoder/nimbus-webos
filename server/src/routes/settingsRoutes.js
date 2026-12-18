import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.use(verifyToken);
router.get('/', asyncHandler(getSettings));
router.patch('/', asyncHandler(updateSettings));

export default router;
