"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// GET /api/notifications - list notifications for authenticated user
router.get('/', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const notifications = await prismaClient_1.default.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
    res.json(notifications);
});
// GET /api/notifications/unread - count unread notifications
router.get('/unread', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const count = await prismaClient_1.default.notification.count({ where: { userId, read: false } });
    res.json({ count });
});
// POST /api/notifications/:id/read - mark a notification as read
router.post('/:id/read', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const id = Number(req.params.id);
    const notif = await prismaClient_1.default.notification.findUnique({ where: { id } });
    if (!notif || notif.userId !== userId)
        return res.status(404).json({ error: 'Not found' });
    await prismaClient_1.default.notification.update({ where: { id }, data: { read: true } });
    res.json({ ok: true });
});
exports.default = router;
