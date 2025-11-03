import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// Get feed (public)
router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;
  const where: any = {};
  if (req.query.authorId) where.authorId = Number(req.query.authorId);
  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      where,
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } },
        _count: { select: { comments: true, likes: true } }
      }
    }),
    prisma.post.count()
  ]);
  res.setHeader('X-Total-Count', String(total));
  res.json(posts);
});

// Create post (authenticated)
router.post('/', authMiddleware, async (req: any, res) => {
  const { content, mediaUrl } = req.body;
  if (!content) return res.status(400).json({ error: 'Content required' });
  const userId = req.userId as number;
  const post = await prisma.post.create({ data: { content, mediaUrl: mediaUrl || null, authorId: userId } });
  const result = await prisma.post.findUnique({ where: { id: post.id }, include: { author: { select: { id: true, username: true } }, _count: { select: { comments: true, likes: true } } } });
  res.json(result);
});

// GET /api/posts/:id - single post
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const post = await prisma.post.findUnique({ where: { id }, include: { author: { select: { id: true, username: true, avatarUrl: true } }, _count: { select: { comments: true, likes: true } } } });
  if (!post) return res.status(404).json({ error: 'Not found' });
  res.json(post);
});

// Delete post (authenticated, owner only)
router.delete('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const userId = req.userId as number;
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) return res.status(404).json({ error: 'Not found' });
  if (post.authorId !== userId) return res.status(403).json({ error: 'Forbidden' });
  await prisma.post.delete({ where: { id } });
  res.json({ ok: true });
});

// Update post (authenticated, owner only)
router.put('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const { content, mediaUrl } = req.body;
  if (!content || typeof content !== 'string' || content.trim().length === 0) return res.status(400).json({ error: 'Content required' });
  const userId = req.userId as number;
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) return res.status(404).json({ error: 'Not found' });
  if (post.authorId !== userId) return res.status(403).json({ error: 'Forbidden' });
  const updated = await prisma.post.update({ where: { id }, data: { content: content.trim(), mediaUrl: mediaUrl || null } });
  res.json(updated);
});

export default router;
