"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const webPush_1 = require("../webPush");
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// GET whether current user liked a post
router.get('/:postId/like', auth_1.default, async (req, res) => {
    const postId = Number(req.params.postId);
    const userId = req.userId;
    const existing = await prismaClient_1.default.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
    res.json({ liked: !!existing });
});
// like a post
router.post('/:postId/like', auth_1.default, async (req, res) => {
    const postId = Number(req.params.postId);
    const userId = req.userId;
    const existing = await prismaClient_1.default.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
    if (existing)
        return res.status(409).json({ error: 'Already liked' });
    const like = await prismaClient_1.default.like.create({ data: { postId, userId } });
    // create notification for post owner
    const post = await prismaClient_1.default.post.findUnique({ where: { id: postId } });
    if (post && post.authorId !== userId) {
        await prismaClient_1.default.notification.create({ data: { userId: post.authorId, type: 'like', payload: { postId, userId } } });
        // emit socket event to post owner room
        const io = req.app.get('io');
        if (io)
            io.to(`user:${post.authorId}`).emit('notification', { type: 'like', postId, from: userId });
        try {
            (0, webPush_1.sendPushToUser)(post.authorId, { title: 'Nuevo like', body: 'Alguien le dio like a tu publicación', data: { type: 'like', postId, from: userId } });
        }
        catch (e) { }
    }
    res.json({ ok: true, likeId: like.id });
});
// check if current user liked a post
router.get('/:postId/like', auth_1.default, async (req, res) => {
    const postId = Number(req.params.postId);
    const userId = req.userId;
    const existing = await prismaClient_1.default.like.findUnique({ where: { postId_userId: { postId, userId } } }).catch(() => null);
    res.json({ liked: !!existing });
});
// unlike
router.delete('/:postId/like', auth_1.default, async (req, res) => {
    const postId = Number(req.params.postId);
    const userId = req.userId;
    await prismaClient_1.default.like.deleteMany({ where: { postId, userId } });
    res.json({ ok: true });
});
exports.default = router;
