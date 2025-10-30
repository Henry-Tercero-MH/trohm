"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// GET /api/stories - list non-expired stories
router.get('/', async (req, res) => {
    const now = new Date();
    const stories = await prismaClient_1.default.story.findMany({
        where: { expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
        include: { author: { select: { id: true, username: true, avatarUrl: true } } }
    });
    res.json(stories);
});
// POST /api/stories - create story (authenticated)
router.post('/', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const { mediaUrl, text } = req.body;
    if (!mediaUrl && !text)
        return res.status(400).json({ error: 'mediaUrl or text required' });
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const created = await prismaClient_1.default.story.create({
        data: {
            authorId: userId,
            mediaUrl: mediaUrl || null,
            text: text || null,
            expiresAt,
        },
        include: { author: { select: { id: true, username: true, avatarUrl: true } } }
    });
    res.json(created);
});
// DELETE /api/stories/:id - delete (owner only)
router.delete('/:id', auth_1.default, async (req, res) => {
    const id = Number(req.params.id);
    const story = await prismaClient_1.default.story.findUnique({ where: { id } });
    if (!story)
        return res.status(404).json({ error: 'Not found' });
    if (story.authorId !== req.userId)
        return res.status(403).json({ error: 'Forbidden' });
    await prismaClient_1.default.story.delete({ where: { id } });
    res.json({ ok: true });
});
exports.default = router;
