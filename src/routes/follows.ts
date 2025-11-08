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
    
    // Create notification for the followed user
    await prisma.notification.create({ 
      data: { 
        userId: followedId, 
        type: 'follow', 
        payload: { followerId } 
      } 
    });
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) io.to(`user:${followedId}`).emit('notification', { type: 'follow', from: followerId });
    
    res.json({ ok: true, followId: f.id });
  } catch (e) {
    console.error('follow create error', e);
    res.status(409).json({ error: 'Already following or invalid', details: String(e) });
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
  if (!followerId) return res.json({ status: 'none' });
  const exists = await prisma.follow.findFirst({ where: { followerId, followedId: id } });
  // Return a status string so frontend can show requested/following states.
  // Currently this app treats all creates as immediate following (no pending request workflow),
  // so we return 'following' if a relation exists, otherwise 'none'.
  res.json({ status: exists ? 'following' : 'none' });
});

// POST /api/users/:id/request
// Some frontends call a "request" endpoint for following; alias it to follow behavior.
router.post('/:id/request', authMiddleware, async (req: any, res) => {
  const followerId = req.userId as number;
  const followedId = Number(req.params.id);
  if (followerId === followedId) return res.status(400).json({ error: 'Cannot follow yourself' });
  try {
    const f = await prisma.follow.create({ data: { followerId, followedId } });
    
    // Create notification for the followed user
    await prisma.notification.create({ 
      data: { 
        userId: followedId, 
        type: 'follow', 
        payload: { followerId } 
      } 
    });
    
    // Emit socket event
    const io = req.app.get('io');
    if (io) io.to(`user:${followedId}`).emit('notification', { type: 'follow', from: followerId });
    
    res.json({ ok: true, followId: f.id });
  } catch (e) {
    console.error('request create error', e);
    res.status(409).json({ error: 'Already following or invalid', details: String(e) });
  }
});

// DELETE /api/users/:id/request - cancel a follow/request (alias for unfollow)
router.delete('/:id/request', authMiddleware, async (req: any, res) => {
  const followerId = req.userId as number;
  const followedId = Number(req.params.id);
  try {
    await prisma.follow.deleteMany({ where: { followerId, followedId } });
    res.json({ ok: true });
  } catch (e) {
    console.error('cancel request error', e);
    res.status(500).json({ error: 'Could not cancel request', details: String(e) });
  }
});

// GET /api/users/:id/following
router.get('/:id/following', async (req, res) => {
  const id = Number(req.params.id);
  const following = await prisma.follow.findMany({ where: { followerId: id }, include: { followed: { select: { id: true, username: true, avatarUrl: true } } } });
  res.json(following.map(f => f.followed));
});

export default router;
