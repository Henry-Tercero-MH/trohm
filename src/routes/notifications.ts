import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// GET /api/notifications - list notifications for authenticated user
router.get('/', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const notifications = await prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  res.json(notifications);
});

// GET /api/notifications/unread - count unread notifications
router.get('/unread', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const count = await prisma.notification.count({ where: { userId, read: false } });
  res.json({ count });
});

// POST /api/notifications/:id/read - mark a notification as read
router.post('/:id/read', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const id = Number(req.params.id);
  const notif = await prisma.notification.findUnique({ where: { id } });
  if (!notif || notif.userId !== userId) return res.status(404).json({ error: 'Not found' });
  await prisma.notification.update({ where: { id }, data: { read: true } });
  res.json({ ok: true });
});

export default router;
