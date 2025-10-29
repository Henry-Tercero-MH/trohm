import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// GET /api/stories - list non-expired stories
router.get('/', async (req, res) => {
  const now = new Date();
  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: now } },
    orderBy: { createdAt: 'desc' },
    include: { author: { select: { id: true, username: true, avatarUrl: true } } }
  });
  res.json(stories);
});

// POST /api/stories - create story (authenticated)
router.post('/', authMiddleware, async (req: any, res) => {
  const userId = req.userId as number;
  const { mediaUrl, text } = req.body;
  if (!mediaUrl && !text) return res.status(400).json({ error: 'mediaUrl or text required' });

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const created = await prisma.story.create({
    data: {
      authorId: userId,
      mediaUrl: mediaUrl || null,
      text: text || null,
      expiresAt,
    },
    include: { author: { select: { id: true, username: true, avatarUrl: true } } }
  });
  res.json(created);
});

// DELETE /api/stories/:id - delete (owner only)
router.delete('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const story = await prisma.story.findUnique({ where: { id } });
  if (!story) return res.status(404).json({ error: 'Not found' });
  if (story.authorId !== req.userId) return res.status(403).json({ error: 'Forbidden' });
  await prisma.story.delete({ where: { id } });
  res.json({ ok: true });
});

export default router;
