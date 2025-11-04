import { Router } from 'express';
import prisma from '../prismaClient';
import { sendPushToUser } from '../webPush';
import authMiddleware from '../middleware/auth';

const router = Router();

// GET /api/messages - inbox for authenticated user
router.get('/', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const msgs = await prisma.message.findMany({ where: { recipientId: userId }, orderBy: { createdAt: 'desc' }, include: { sender: { select: { id: true, username: true } } } });
  res.json(msgs);
});

// POST /api/messages - send message { recipientId, content }
router.post('/', authMiddleware, async (req: any, res) => {
  const senderId = req.userId as number;
  const { recipientId, content } = req.body;
  if (!recipientId || !content) return res.status(400).json({ error: 'Missing fields' });

  const rid = Number(recipientId);
  // Verify recipient exists to avoid FK constraint errors
  const recipient = await prisma.user.findUnique({ where: { id: rid } });
  if (!recipient) return res.status(404).json({ error: 'Recipient not found' });

  try {
    const message = await prisma.message.create({ data: { senderId, recipientId: rid, content } });

  // notify recipient
  await prisma.notification.create({ data: { userId: rid, type: 'message', payload: { messageId: message.id, from: senderId } } });
  const io = req.app.get('io');
  if (io) io.to(`user:${rid}`).emit('notification', { type: 'message', from: senderId, messageId: message.id });
  try { sendPushToUser(rid, { title: 'Nuevo mensaje', body: (message.content || '').slice(0, 80), data: { type: 'message', messageId: message.id, from: senderId } }); } catch (e) {}

    return res.json(message);
  } catch (err: any) {
    // If Prisma throws a FK error or other DB error, return a clear response
    console.error('Error creating message:', err?.message || err);
    return res.status(500).json({ error: 'Could not create message' });
  }
});

// GET /api/messages/thread/:userId - full conversation between authenticated user and :userId
router.get('/thread/:userId', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const otherId = Number(req.params.userId);
  if (Number.isNaN(otherId)) return res.status(400).json({ error: 'Invalid userId' });

  try {
    const msgs = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: userId, recipientId: otherId },
          { senderId: otherId, recipientId: userId }
        ]
      },
      orderBy: { createdAt: 'asc' },
      include: { sender: { select: { id: true, username: true } }, recipient: { select: { id: true, username: true } } }
    });
    return res.json(msgs);
  } catch (err: any) {
    console.error('Error fetching thread:', err?.message || err);
    return res.status(500).json({ error: 'Could not fetch thread' });
  }
});

// Update a message (authenticated, sender only)
router.put('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const userId = req.userId as number;
  const { content } = req.body;
  if (!content || typeof content !== 'string') return res.status(400).json({ error: 'Content required' });
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg) return res.status(404).json({ error: 'Not found' });
  if (msg.senderId !== userId) return res.status(403).json({ error: 'Forbidden' });
  const updated = await prisma.message.update({ where: { id }, data: { content } });
  return res.json(updated);
});

// Delete a message (authenticated, sender only)
router.delete('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const userId = req.userId as number;
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg) return res.status(404).json({ error: 'Not found' });
  if (msg.senderId !== userId) return res.status(403).json({ error: 'Forbidden' });
  await prisma.message.delete({ where: { id } });
  return res.json({ ok: true });
});

export default router;
