"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const webPush_1 = require("../webPush");
const auth_1 = __importDefault(require("../middleware/auth"));
const express_validator_1 = require("express-validator");
const router = (0, express_1.Router)();
// list comments for a post
router.get('/:postId', async (req, res) => {
    const postId = Number(req.params.postId);
    const comments = await prismaClient_1.default.comment.findMany({ where: { postId }, include: { author: { select: { id: true, username: true, avatarUrl: true } } }, orderBy: { createdAt: 'asc' } });
    res.json(comments);
});
// list comments under explicit /:postId/comments for clarity
router.get('/:postId/comments', async (req, res) => {
    const postId = Number(req.params.postId);
    const comments = await prismaClient_1.default.comment.findMany({ where: { postId }, include: { author: { select: { id: true, username: true, avatarUrl: true } } }, orderBy: { createdAt: 'asc' } });
    res.json(comments);
});
// create comment
router.post('/:postId', auth_1.default, (0, express_validator_1.body)('content').isLength({ min: 1 }), async (req, res) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });
    const postId = Number(req.params.postId);
    const userId = req.userId;
    const comment = await prismaClient_1.default.comment.create({ data: { postId, authorId: userId, content: req.body.content } });
    const post = await prismaClient_1.default.post.findUnique({ where: { id: postId } });
    if (post && post.authorId !== userId) {
        await prismaClient_1.default.notification.create({ data: { userId: post.authorId, type: 'comment', payload: { postId, commentId: comment.id, userId } } });
        const io = req.app.get('io');
        if (io)
            io.to(`user:${post.authorId}`).emit('notification', { type: 'comment', postId, commentId: comment.id, from: userId });
        // attempt to send web push as well (if user has subscriptions)
        try {
            (0, webPush_1.sendPushToUser)(post.authorId, { title: 'Nuevo comentario', body: `${req.body.content?.slice?.(0, 80) || 'Tienes un nuevo comentario'}`, data: { type: 'comment', postId, commentId: comment.id, from: userId } });
        }
        catch (e) { }
    }
    res.json(comment);
});
// create comment via explicit path /:postId/comments
router.post('/:postId/comments', auth_1.default, (0, express_validator_1.body)('content').isLength({ min: 1 }), async (req, res) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });
    const postId = Number(req.params.postId);
    const userId = req.userId;
    const comment = await prismaClient_1.default.comment.create({ data: { postId, authorId: userId, content: req.body.content } });
    const post = await prismaClient_1.default.post.findUnique({ where: { id: postId } });
    if (post && post.authorId !== userId) {
        await prismaClient_1.default.notification.create({ data: { userId: post.authorId, type: 'comment', payload: { postId, commentId: comment.id, userId } } });
        const io = req.app.get('io');
        if (io)
            io.to(`user:${post.authorId}`).emit('notification', { type: 'comment', postId, commentId: comment.id, from: userId });
    }
    res.json(comment);
});
// Update a comment (authenticated, owner only)
router.put('/:postId/:commentId', auth_1.default, (0, express_validator_1.body)('content').isLength({ min: 1 }), async (req, res) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });
    const postId = Number(req.params.postId);
    const commentId = Number(req.params.commentId);
    const userId = req.userId;
    const comment = await prismaClient_1.default.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.postId !== postId)
        return res.status(404).json({ error: 'Not found' });
    if (comment.authorId !== userId)
        return res.status(403).json({ error: 'Forbidden' });
    const updated = await prismaClient_1.default.comment.update({ where: { id: commentId }, data: { content: req.body.content } });
    res.json(updated);
});
// Delete a comment (authenticated, owner only)
router.delete('/:postId/:commentId', auth_1.default, async (req, res) => {
    const postId = Number(req.params.postId);
    const commentId = Number(req.params.commentId);
    const userId = req.userId;
    const comment = await prismaClient_1.default.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.postId !== postId)
        return res.status(404).json({ error: 'Not found' });
    if (comment.authorId !== userId)
        return res.status(403).json({ error: 'Forbidden' });
    await prismaClient_1.default.comment.delete({ where: { id: commentId } });
    res.json({ ok: true });
});
exports.default = router;
