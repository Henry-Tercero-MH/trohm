"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prismaClient_1 = __importDefault(require("../prismaClient"));
const express_validator_1 = require("express-validator");
const crypto_1 = __importDefault(require("crypto"));
const auth_1 = __importDefault(require("../middleware/auth"));
// helper: create a refresh token record
async function createRefreshToken(userId) {
    const token = crypto_1.default.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days
    await prismaClient_1.default.refreshToken.create({ data: { userId, token, expiresAt } });
    return { token, expiresAt };
}
const router = (0, express_1.Router)();
router.post('/register', (0, express_validator_1.body)('username').isLength({ min: 3 }), (0, express_validator_1.body)('email').isEmail(), (0, express_validator_1.body)('password').isLength({ min: 6 }), async (req, res) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });
    const { username, email, password } = req.body;
    const existing = await prismaClient_1.default.user.findFirst({ where: { OR: [{ email }, { username }] } });
    if (existing)
        return res.status(409).json({ error: 'User exists' });
    const hashed = await bcryptjs_1.default.hash(password, 10);
    const user = await prismaClient_1.default.user.create({ data: { username, email, password: hashed } });
    res.json({ id: user.id, username: user.username, email: user.email });
});
router.post('/login', (0, express_validator_1.body)('email').isEmail(), (0, express_validator_1.body)('password').isLength({ min: 6 }), async (req, res) => {
    const errors = (0, express_validator_1.validationResult)(req);
    if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    console.log('[auth] POST /login body:', { email: email?.toString?.(), password: password ? '***' : null });
    const user = await prismaClient_1.default.user.findUnique({ where: { email } });
    if (!user) {
        console.log('[auth] login failed: user not found for', email);
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcryptjs_1.default.compare(password, user.password);
    if (!ok) {
        console.log('[auth] login failed: bad password for', email);
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jsonwebtoken_1.default.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    // create refresh token stored in DB and return it in the JSON response
    const { token: refreshToken } = await createRefreshToken(user.id);
    // set refresh token as httpOnly secure cookie as well as return it in body for compatibility
    try {
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'none',
            maxAge: 60 * 24 * 60 * 60 * 1000 // 60 days
        });
    }
    catch (e) {
        // ignore cookie set failures
    }
    res.json({ token, refreshToken });
});
// refresh token endpoint: reads cookie
router.post('/refresh', async (req, res) => {
    // Accept refresh token from body, header or cookie (body preferred)
    const cookies = req.cookies;
    const r = (req.body && req.body.refreshToken) || req.headers['x-refresh-token'] || cookies?.refreshToken || (req.headers.authorization ? req.headers.authorization.split(' ')[1] : undefined);
    // helpful diagnostics for cross-device/debugging
    console.log('[auth] POST /refresh - origin:', req.get('origin'), 'ip:', req.ip);
    console.log('[auth] POST /refresh - sources: body:', !!(req.body && req.body.refreshToken), 'header x-refresh-token:', !!req.headers['x-refresh-token'], 'cookie:', !!cookies?.refreshToken, 'authorization header:', !!req.headers.authorization);
    console.log('[auth] POST /refresh token-present:', !!r);
    if (!r)
        return res.status(401).json({ error: 'No refresh token' });
    const record = await prismaClient_1.default.refreshToken.findUnique({ where: { token: r } });
    if (!record || record.revoked || record.expiresAt < new Date())
        return res.status(401).json({ error: 'Invalid refresh token' });
    // Rotate refresh token: revoke the old one and issue a brand new refresh token
    try {
        await prismaClient_1.default.refreshToken.update({ where: { token: r }, data: { revoked: true } });
    }
    catch (e) {
        // if update fails, continue (we'll still issue a new token)
    }
    const { token: newRefreshToken } = await createRefreshToken(record.userId);
    const token = jsonwebtoken_1.default.sign({ userId: record.userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
    // set the new refresh token as httpOnly cookie too
    try {
        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'none',
            maxAge: 60 * 24 * 60 * 60 * 1000
        });
    }
    catch (e) { }
    // Return new access token and new refresh token in body
    res.json({ token, refreshToken: newRefreshToken });
});
// logout: revoke refresh token
router.post('/logout', auth_1.default, async (req, res) => {
    // Accept refresh token from body or header for logout and revoke it
    const cookies = req.cookies;
    const r = (req.body && req.body.refreshToken) || req.headers['x-refresh-token'] || cookies?.refreshToken || (req.headers.authorization ? req.headers.authorization.split(' ')[1] : undefined);
    if (r) {
        await prismaClient_1.default.refreshToken.updateMany({ where: { token: r }, data: { revoked: true } });
    }
    // Set user as offline
    const userId = req.userId;
    if (userId) {
        await prismaClient_1.default.user.update({
            where: { id: userId },
            data: { isOnline: false, lastSeen: new Date() }
        }).catch(() => {
            // Ignore errors
        });
    }
    // clear cookie as well
    try {
        res.clearCookie('refreshToken');
    }
    catch (e) { }
    res.json({ ok: true });
});
// GET /me - return current user (protected)
router.get('/me', auth_1.default, async (req, res) => {
    const id = req.userId;
    if (!id)
        return res.status(401).json({ error: 'Unauthorized' });
    const user = await prismaClient_1.default.user.findUnique({ where: { id }, select: { id: true, username: true, email: true, bio: true, avatarUrl: true, isOnline: true, lastSeen: true, createdAt: true } });
    if (!user)
        return res.status(404).json({ error: 'Not found' });
    res.json(user);
});
exports.default = router;
