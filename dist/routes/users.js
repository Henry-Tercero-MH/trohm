"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// GET /api/users - list users
router.get('/', async (req, res) => {
    const users = await prismaClient_1.default.user.findMany({ select: { id: true, username: true, bio: true, avatarUrl: true, isOnline: true, lastSeen: true, createdAt: true } });
    res.json(users);
});
// GET /api/users/:id - get public profile
router.get('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const user = await prismaClient_1.default.user.findUnique({ where: { id }, select: { id: true, username: true, bio: true, avatarUrl: true, isOnline: true, lastSeen: true, createdAt: true } });
    if (!user)
        return res.status(404).json({ error: 'Not found' });
    res.json(user);
});
// PATCH /api/users/:id - update profile (owner only)
router.patch('/:id', auth_1.default, async (req, res) => {
    const id = Number(req.params.id);
    const userId = req.userId;
    if (id !== userId)
        return res.status(403).json({ error: 'Forbidden' });
    const { username, bio, avatarUrl } = req.body;
    const data = {};
    if (username)
        data.username = username;
    if (bio !== undefined)
        data.bio = bio;
    if (avatarUrl !== undefined)
        data.avatarUrl = avatarUrl;
    try {
        const updated = await prismaClient_1.default.user.update({ where: { id }, data, select: { id: true, username: true, bio: true, avatarUrl: true, createdAt: true } });
        res.json(updated);
    }
    catch (err) {
        res.status(400).json({ error: err?.message || 'Could not update' });
    }
});
// Protected: follow/unfollow are mounted in follows route under /api/users
exports.default = router;
