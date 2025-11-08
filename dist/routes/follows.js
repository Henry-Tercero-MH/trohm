"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const router = (0, express_1.Router)();
// POST /api/users/:id/follow - follow user
router.post('/:id/follow', auth_1.default, async (req, res) => {
    const followerId = req.userId;
    const followedId = Number(req.params.id);
    if (followerId === followedId)
        return res.status(400).json({ error: 'Cannot follow yourself' });
    try {
        const f = await prismaClient_1.default.follow.create({ data: { followerId, followedId } });
        // Create notification for the followed user
        await prismaClient_1.default.notification.create({
            data: {
                userId: followedId,
                type: 'follow',
                payload: { followerId }
            }
        });
        // Emit socket event
        const io = req.app.get('io');
        if (io)
            io.to(`user:${followedId}`).emit('notification', { type: 'follow', from: followerId });
        res.json({ ok: true, followId: f.id });
    }
    catch (e) {
        console.error('follow create error', e);
        res.status(409).json({ error: 'Already following or invalid', details: String(e) });
    }
});
// DELETE /api/users/:id/follow - unfollow
router.delete('/:id/follow', auth_1.default, async (req, res) => {
    const followerId = req.userId;
    const followedId = Number(req.params.id);
    await prismaClient_1.default.follow.deleteMany({ where: { followerId, followedId } });
    res.json({ ok: true });
});
// GET /api/users/:id/followers
router.get('/:id/followers', async (req, res) => {
    const id = Number(req.params.id);
    const followers = await prismaClient_1.default.follow.findMany({ where: { followedId: id }, include: { follower: { select: { id: true, username: true, avatarUrl: true } } } });
    res.json(followers.map(f => f.follower));
});
// GET /api/users/:id/follow-status
// Returns whether the current authenticated user follows the target user.
// Auth is optional: if no valid token is provided, returns { following: false }
router.get('/:id/follow-status', async (req, res) => {
    const id = Number(req.params.id);
    const auth = req.headers.authorization;
    let followerId;
    if (auth && auth.startsWith('Bearer ')) {
        const token = auth.split(' ')[1];
        try {
            const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
            followerId = payload.userId;
        }
        catch (e) {
            // invalid token -> treat as unauthenticated
        }
    }
    if (!followerId)
        return res.json({ status: 'none' });
    const exists = await prismaClient_1.default.follow.findFirst({ where: { followerId, followedId: id } });
    // Return a status string so frontend can show requested/following states.
    // Currently this app treats all creates as immediate following (no pending request workflow),
    // so we return 'following' if a relation exists, otherwise 'none'.
    res.json({ status: exists ? 'following' : 'none' });
});
// POST /api/users/:id/request
// Some frontends call a "request" endpoint for following; alias it to follow behavior.
router.post('/:id/request', auth_1.default, async (req, res) => {
    const followerId = req.userId;
    const followedId = Number(req.params.id);
    if (followerId === followedId)
        return res.status(400).json({ error: 'Cannot follow yourself' });
    try {
        const f = await prismaClient_1.default.follow.create({ data: { followerId, followedId } });
        // Create notification for the followed user
        await prismaClient_1.default.notification.create({
            data: {
                userId: followedId,
                type: 'follow',
                payload: { followerId }
            }
        });
        // Emit socket event
        const io = req.app.get('io');
        if (io)
            io.to(`user:${followedId}`).emit('notification', { type: 'follow', from: followerId });
        res.json({ ok: true, followId: f.id });
    }
    catch (e) {
        console.error('request create error', e);
        res.status(409).json({ error: 'Already following or invalid', details: String(e) });
    }
});
// DELETE /api/users/:id/request - cancel a follow/request (alias for unfollow)
router.delete('/:id/request', auth_1.default, async (req, res) => {
    const followerId = req.userId;
    const followedId = Number(req.params.id);
    try {
        await prismaClient_1.default.follow.deleteMany({ where: { followerId, followedId } });
        res.json({ ok: true });
    }
    catch (e) {
        console.error('cancel request error', e);
        res.status(500).json({ error: 'Could not cancel request', details: String(e) });
    }
});
// GET /api/users/:id/following
router.get('/:id/following', async (req, res) => {
    const id = Number(req.params.id);
    const following = await prismaClient_1.default.follow.findMany({ where: { followerId: id }, include: { followed: { select: { id: true, username: true, avatarUrl: true } } } });
    res.json(following.map(f => f.followed));
});
exports.default = router;
