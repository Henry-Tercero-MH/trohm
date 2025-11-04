import { Router } from 'express';
import prisma from '../prismaClient';
import { sendPushToUser } from '../webPush';
import authMiddleware from '../middleware/auth';

const router = Router();

// GET whether current user liked a post
router.get('/:postId/like', authMiddleware, async (req: any, res) => {
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  const existing = await prisma.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
  res.json({ liked: !!existing });
});

// like a post
router.post('/:postId/like', authMiddleware, async (req: any, res) => {
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  const existing = await prisma.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
  if (existing) return res.status(409).json({ error: 'Already liked' });
  const like = await prisma.like.create({ data: { postId, userId } });

  // create notification for post owner
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (post && post.authorId !== userId) {
  await prisma.notification.create({ data: { userId: post.authorId, type: 'like', payload: { postId, userId } } });
  // emit socket event to post owner room
  const io = req.app.get('io');
  if (io) io.to(`user:${post.authorId}`).emit('notification', { type: 'like', postId, from: userId });
  try { sendPushToUser(post.authorId, { title: 'Nuevo like', body: 'Alguien le dio like a tu publicación', data: { type: 'like', postId, from: userId } }); } catch (e) {}
  }

  res.json({ ok: true, likeId: like.id });
});

// check if current user liked a post
router.get('/:postId/like', authMiddleware, async (req: any, res) => {
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  const existing = await prisma.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
  res.json({ liked: !!existing });
});

// unlike
router.delete('/:postId/like', authMiddleware, async (req: any, res) => {
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  await prisma.like.deleteMany({ where: { postId, userId } });
  res.json({ ok: true });
});

export default router;
