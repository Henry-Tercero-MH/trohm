"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// POST /api/users/:id/follow - follow user
router.post('/:id/follow', auth_1.default, async (req, res) => {
    const followerId = req.userId;
    const followedId = Number(req.params.id);
    if (followerId === followedId)
        return res.status(400).json({ error: 'Cannot follow yourself' });
    try {
        const f = await prismaClient_1.default.follow.create({ data: { followerId, followedId } });
        res.json({ ok: true, followId: f.id });
    }
    catch (e) {
        res.status(409).json({ error: 'Already following or invalid' });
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
// GET /api/users/:id/following
router.get('/:id/following', async (req, res) => {
    const id = Number(req.params.id);
    const following = await prismaClient_1.default.follow.findMany({ where: { followerId: id }, include: { followed: { select: { id: true, username: true, avatarUrl: true } } } });
    res.json(following.map(f => f.followed));
});
exports.default = router;
