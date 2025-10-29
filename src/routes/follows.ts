import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';

const router = Router();

// POST /api/users/:id/follow - follow user
router.post('/:id/follow', authMiddleware, async (req: any, res) => {
  const followerId = req.userId as number;
  const followedId = Number(req.params.id);
  if (followerId === followedId) return res.status(400).json({ error: 'Cannot follow yourself' });
  try {
    const f = await prisma.follow.create({ data: { followerId, followedId } });
    res.json({ ok: true, followId: f.id });
  } catch (e) {
    res.status(409).json({ error: 'Already following or invalid' });
  }
});

// DELETE /api/users/:id/follow - unfollow
router.delete('/:id/follow', authMiddleware, async (req: any, res) => {
  const followerId = req.userId as number;
  const followedId = Number(req.params.id);
  await prisma.follow.deleteMany({ where: { followerId, followedId } });
  res.json({ ok: true });
});

// GET /api/users/:id/followers
router.get('/:id/followers', async (req, res) => {
  const id = Number(req.params.id);
  const followers = await prisma.follow.findMany({ where: { followedId: id }, include: { follower: { select: { id: true, username: true, avatarUrl: true } } } });
  res.json(followers.map(f => f.follower));
});

// GET /api/users/:id/following
router.get('/:id/following', async (req, res) => {
  const id = Number(req.params.id);
  const following = await prisma.follow.findMany({ where: { followerId: id }, include: { followed: { select: { id: true, username: true, avatarUrl: true } } } });
  res.json(following.map(f => f.followed));
});

export default router;
