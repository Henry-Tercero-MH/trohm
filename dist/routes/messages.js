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
// GET /api/messages - inbox for authenticated user
router.get('/', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const msgs = await prismaClient_1.default.message.findMany({ where: { recipientId: userId }, orderBy: { createdAt: 'desc' }, include: { sender: { select: { id: true, username: true } } } });
    res.json(msgs);
});
// POST /api/messages - send message { recipientId, content }
router.post('/', auth_1.default, async (req, res) => {
    const senderId = req.userId;
    const { recipientId, content } = req.body;
    if (!recipientId || !content)
        return res.status(400).json({ error: 'Missing fields' });
    const rid = Number(recipientId);
    // Verify recipient exists to avoid FK constraint errors
    const recipient = await prismaClient_1.default.user.findUnique({ where: { id: rid } });
    if (!recipient)
        return res.status(404).json({ error: 'Recipient not found' });
    try {
        const message = await prismaClient_1.default.message.create({ data: { senderId, recipientId: rid, content } });
        // notify recipient
        await prismaClient_1.default.notification.create({ data: { userId: rid, type: 'message', payload: { messageId: message.id, from: senderId } } });
        const io = req.app.get('io');
        if (io)
            io.to(`user:${rid}`).emit('notification', { type: 'message', from: senderId, messageId: message.id });
        try {
            (0, webPush_1.sendPushToUser)(rid, { title: 'Nuevo mensaje', body: (message.content || '').slice(0, 80), data: { type: 'message', messageId: message.id, from: senderId } });
        }
        catch (e) { }
        return res.json(message);
    }
    catch (err) {
        // If Prisma throws a FK error or other DB error, return a clear response
        console.error('Error creating message:', err?.message || err);
        return res.status(500).json({ error: 'Could not create message' });
    }
});
// GET /api/messages/thread/:userId - full conversation between authenticated user and :userId
router.get('/thread/:userId', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const otherId = Number(req.params.userId);
    if (Number.isNaN(otherId))
        return res.status(400).json({ error: 'Invalid userId' });
    try {
        const msgs = await prismaClient_1.default.message.findMany({
            where: {
                OR: [
                    { senderId: userId, recipientId: otherId },
                    { senderId: otherId, recipientId: userId }
                ]
            },
            orderBy: { createdAt: 'asc' },
            include: { sender: { select: { id: true, username: true } }, recipient: { select: { id: true, username: true } } }
        });
        return res.json(msgs);
    }
    catch (err) {
        console.error('Error fetching thread:', err?.message || err);
        return res.status(500).json({ error: 'Could not fetch thread' });
    }
});
// Update a message (authenticated, sender only)
router.put('/:id', auth_1.default, async (req, res) => {
    const id = Number(req.params.id);
    const userId = req.userId;
    const { content } = req.body;
    if (!content || typeof content !== 'string')
        return res.status(400).json({ error: 'Content required' });
    const msg = await prismaClient_1.default.message.findUnique({ where: { id } });
    if (!msg)
        return res.status(404).json({ error: 'Not found' });
    if (msg.senderId !== userId)
        return res.status(403).json({ error: 'Forbidden' });
    const updated = await prismaClient_1.default.message.update({ where: { id }, data: { content } });
    return res.json(updated);
});
// Delete a message (authenticated, sender only)
router.delete('/:id', auth_1.default, async (req, res) => {
    const id = Number(req.params.id);
    const userId = req.userId;
    const msg = await prismaClient_1.default.message.findUnique({ where: { id } });
    if (!msg)
        return res.status(404).json({ error: 'Not found' });
    if (msg.senderId !== userId)
        return res.status(403).json({ error: 'Forbidden' });
    await prismaClient_1.default.message.delete({ where: { id } });
    return res.json({ ok: true });
});
exports.default = router;
