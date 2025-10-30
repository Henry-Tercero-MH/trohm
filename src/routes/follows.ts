import { Router } from 'express';
import prisma from '../prismaClient';
import authMiddleware from '../middleware/auth';
import jwt from 'jsonwebtoken';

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

// GET /api/users/:id/follow-status
// Returns whether the current authenticated user follows the target user.
// Auth is optional: if no valid token is provided, returns { following: false }
router.get('/:id/follow-status', async (req: any, res) => {
  const id = Number(req.params.id);
  const auth = req.headers.authorization as string | undefined;
  let followerId: number | undefined;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.split(' ')[1];
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
      followerId = payload.userId as number | undefined;
    } catch (e) {
      // invalid token -> treat as unauthenticated
    }
  }
  if (!followerId) return res.json({ following: false });
  const exists = await prisma.follow.findFirst({ where: { followerId, followedId: id } });
  res.json({ following: !!exists });
});

// POST /api/users/:id/request
// Some frontends call a "request" endpoint for following; alias it to follow behavior.
router.post('/:id/request', authMiddleware, async (req: any, res) => {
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

// GET /api/users/:id/following
router.get('/:id/following', async (req, res) => {
  const id = Number(req.params.id);
  const following = await prisma.follow.findMany({ where: { followerId: id }, include: { followed: { select: { id: true, username: true, avatarUrl: true } } } });
  res.json(following.map(f => f.followed));
});

export default router;
