import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// GET /api/users - list users
router.get('/', async (req, res) => {
  const users = await prisma.user.findMany({ select: { id: true, username: true, bio: true, avatarUrl: true, isOnline: true, lastSeen: true, createdAt: true } });
  res.json(users);
});

// GET /api/users/:id - get public profile
router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, username: true, bio: true, avatarUrl: true, isOnline: true, lastSeen: true, createdAt: true } });
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(user);
});

// PATCH /api/users/:id - update profile (owner only)
router.patch('/:id', authMiddleware, async (req: any, res) => {
  const id = Number(req.params.id);
  const userId = req.userId as number;
  if (id !== userId) return res.status(403).json({ error: 'Forbidden' });
  const { username, bio, avatarUrl } = req.body;
  const data: any = {};
  if (username) data.username = username;
  if (bio !== undefined) data.bio = bio;
  if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;
  try {
    const updated = await prisma.user.update({ where: { id }, data, select: { id: true, username: true, bio: true, avatarUrl: true, createdAt: true } });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Could not update' });
  }
});

// Protected: follow/unfollow are mounted in follows route under /api/users

export default router;
