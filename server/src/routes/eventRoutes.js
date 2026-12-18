import { Router } from 'express';
import { verifyMediaToken } from '../middleware/authMiddleware.js';
import { registerRealtimeClient } from '../services/realtimeService.js';

const router = Router();

router.get('/stream', verifyMediaToken, (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });

  const cleanup = registerRealtimeClient(req.user._id, res);
  req.on('close', cleanup);
});

export default router;
