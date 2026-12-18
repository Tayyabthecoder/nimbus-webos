import { Router } from 'express';
import {
  copyNode,
  createNode,
  deleteNodePermanent,
  emptyTrash,
  getFsStats,
  getFsTree,
  updateNode,
} from '../controllers/fsController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.use(verifyToken);

router.get('/tree', asyncHandler(getFsTree));
router.get('/stats', asyncHandler(getFsStats));
router.post('/node', asyncHandler(createNode));
router.patch('/node/:id', asyncHandler(updateNode));
router.post('/node/:id/copy', asyncHandler(copyNode));
router.delete('/node/:id', asyncHandler(deleteNodePermanent));
router.delete('/trash', asyncHandler(emptyTrash));

export default router;
