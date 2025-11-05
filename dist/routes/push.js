"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prismaClient_1 = __importDefault(require("../prismaClient"));
const auth_1 = __importDefault(require("../middleware/auth"));
const router = (0, express_1.Router)();
// POST /api/push/subscribe - body: subscription (PushSubscription JSON)
router.post('/subscribe', auth_1.default, async (req, res) => {
    const userId = req.userId;
    const sub = req.body;
    if (!sub || !sub.endpoint)
        return res.status(400).json({ error: 'Invalid subscription' });
    try {
        await prismaClient_1.default.pushSubscription.upsert({
            where: { endpoint: sub.endpoint },
            update: { keys: sub.keys, userId },
            create: { endpoint: sub.endpoint, keys: sub.keys, userId }
        });
        res.json({ ok: true });
    }
    catch (e) {
        console.error('Error saving push subscription', e);
        res.status(500).json({ error: 'Could not save subscription' });
    }
});
// DELETE /api/push/unsubscribe - body: { endpoint }
router.post('/unsubscribe', auth_1.default, async (req, res) => {
    const { endpoint } = req.body || {};
    if (!endpoint)
        return res.status(400).json({ error: 'Missing endpoint' });
    try {
        await prismaClient_1.default.pushSubscription.deleteMany({ where: { endpoint } });
        res.json({ ok: true });
    }
    catch (e) {
        console.error('Error removing subscription', e);
        res.status(500).json({ error: 'Could not remove subscription' });
    }
});
exports.default = router;
