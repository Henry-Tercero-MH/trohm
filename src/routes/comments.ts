import { Router } from 'express';
import prisma from '../prismaClient';
import { sendPushToUser } from '../webPush';
import authMiddleware from '../middleware/auth';
import { body, validationResult } from 'express-validator';

const router = Router();

// list comments for a post
router.get('/:postId', async (req, res) => {
  const postId = Number(req.params.postId);
  const comments = await prisma.comment.findMany({ where: { postId }, include: { author: { select: { id: true, username: true, avatarUrl: true } } }, orderBy: { createdAt: 'asc' } });
  res.json(comments);
});

// list comments under explicit /:postId/comments for clarity
router.get('/:postId/comments', async (req, res) => {
  const postId = Number(req.params.postId);
  const comments = await prisma.comment.findMany({ where: { postId }, include: { author: { select: { id: true, username: true, avatarUrl: true } } }, orderBy: { createdAt: 'asc' } });
  res.json(comments);
});

// create comment
router.post('/:postId', authMiddleware, body('content').isLength({ min: 1 }), async (req: any, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  const comment = await prisma.comment.create({ data: { postId, authorId: userId, content: req.body.content } });

  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (post && post.authorId !== userId) {
  await prisma.notification.create({ data: { userId: post.authorId, type: 'comment', payload: { postId, commentId: comment.id, userId } } });
  const io = req.app.get('io');
  if (io) io.to(`user:${post.authorId}`).emit('notification', { type: 'comment', postId, commentId: comment.id, from: userId });
  // attempt to send web push as well (if user has subscriptions)
  try { sendPushToUser(post.authorId, { title: 'Nuevo comentario', body: `${req.body.content?.slice?.(0, 80) || 'Tienes un nuevo comentario'}`, data: { type: 'comment', postId, commentId: comment.id, from: userId } }); } catch (e) {}
  }

  res.json(comment);
});

// create comment via explicit path /:postId/comments
router.post('/:postId/comments', authMiddleware, body('content').isLength({ min: 1 }), async (req: any, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const postId = Number(req.params.postId);
  const userId = req.userId as number;
  const comment = await prisma.comment.create({ data: { postId, authorId: userId, content: req.body.content } });

  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (post && post.authorId !== userId) {
    await prisma.notification.create({ data: { userId: post.authorId, type: 'comment', payload: { postId, commentId: comment.id, userId } } });
    const io = req.app.get('io');
    if (io) io.to(`user:${post.authorId}`).emit('notification', { type: 'comment', postId, commentId: comment.id, from: userId });
  }

  res.json(comment);
});

// Update a comment (authenticated, owner only)
router.put('/:postId/:commentId', authMiddleware, body('content').isLength({ min: 1 }), async (req: any, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const postId = Number(req.params.postId);
  const commentId = Number(req.params.commentId);
  const userId = req.userId as number;
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.postId !== postId) return res.status(404).json({ error: 'Not found' });
  if (comment.authorId !== userId) return res.status(403).json({ error: 'Forbidden' });
  const updated = await prisma.comment.update({ where: { id: commentId }, data: { content: req.body.content } });
  res.json(updated);
});

// Delete a comment (authenticated, owner only)
router.delete('/:postId/:commentId', authMiddleware, async (req: any, res) => {
  const postId = Number(req.params.postId);
  const commentId = Number(req.params.commentId);
  const userId = req.userId as number;
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.postId !== postId) return res.status(404).json({ error: 'Not found' });
  if (comment.authorId !== userId) return res.status(403).json({ error: 'Forbidden' });
  await prisma.comment.delete({ where: { id: commentId } });
  res.json({ ok: true });
});

export default router;
