import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// POST /api/push/subscribe - body: subscription (PushSubscription JSON)
router.post('/subscribe', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const sub = req.body;
  if (!sub || !sub.endpoint) return res.status(400).json({ error: 'Invalid subscription' });
  try {
    await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      update: { keys: sub.keys, userId },
      create: { endpoint: sub.endpoint, keys: sub.keys, userId }
    });
    res.json({ ok: true });
  } catch (e) {
    console.error('Error saving push subscription', e);
    res.status(500).json({ error: 'Could not save subscription' });
  }
});

// DELETE /api/push/unsubscribe - body: { endpoint }
router.post('/unsubscribe', authMiddleware, async (req: any, res) => {
  const { endpoint } = req.body || {};
  if (!endpoint) return res.status(400).json({ error: 'Missing endpoint' });
  try {
    await prisma.pushSubscription.deleteMany({ where: { endpoint } });
    res.json({ ok: true });
  } catch (e) {
    console.error('Error removing subscription', e);
    res.status(500).json({ error: 'Could not remove subscription' });
  }
});

export default router;
