import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { body, validationResult } from 'express-validator';
import crypto from 'crypto';
import authMiddleware from '../middleware/auth';

// helper: create a refresh token record
async function createRefreshToken(userId: number) {
  const token = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days
  await prisma.refreshToken.create({ data: { userId, token, expiresAt } });
  return { token, expiresAt };
}

const router = Router();

router.post('/register',
  body('username').isLength({ min: 3 }),
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { username, email, password } = req.body;
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
    if (existing) return res.status(409).json({ error: 'User exists' });
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { username, email, password: hashed } });
    res.json({ id: user.id, username: user.username, email: user.email });
  }
);

router.post('/login',
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    console.log('[auth] POST /login body:', { email: email?.toString?.(), password: password ? '***' : null });
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.log('[auth] login failed: user not found for', email);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      console.log('[auth] login failed: bad password for', email);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
    // create refresh token stored in DB and return it in the JSON response
    const { token: refreshToken } = await createRefreshToken(user.id);
    res.json({ token, refreshToken });
  }
);

// refresh token endpoint: reads cookie
router.post('/refresh', async (req, res) => {
  // Accept refresh token from body, header or cookie (body preferred)
  const cookies = req.cookies as any;
  const r = (req.body && req.body.refreshToken) || (req.headers['x-refresh-token'] as string | undefined) || (cookies?.refreshToken as string | undefined) || (req.headers.authorization ? (req.headers.authorization as string).split(' ')[1] : undefined);
  console.log('[auth] POST /refresh token-present:', !!r);
  if (!r) return res.status(401).json({ error: 'No refresh token' });
  const record = await prisma.refreshToken.findUnique({ where: { token: r } });
  if (!record || record.revoked || record.expiresAt < new Date()) return res.status(401).json({ error: 'Invalid refresh token' });
  // Rotate refresh token: revoke the old one and issue a brand new refresh token
  try {
    await prisma.refreshToken.update({ where: { token: r }, data: { revoked: true } });
  } catch (e) {
    // if update fails, continue (we'll still issue a new token)
  }
  const { token: newRefreshToken } = await createRefreshToken(record.userId);
  const token = jwt.sign({ userId: record.userId }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
  // Return new access token and new refresh token in body (no httpOnly cookie used)
  res.json({ token, refreshToken: newRefreshToken });
});

// logout: revoke refresh token
router.post('/logout', async (req, res) => {
  // Accept refresh token from body or header for logout and revoke it
  const cookies = req.cookies as any;
  const r = (req.body && req.body.refreshToken) || (req.headers['x-refresh-token'] as string | undefined) || (cookies?.refreshToken as string | undefined) || (req.headers.authorization ? (req.headers.authorization as string).split(' ')[1] : undefined);
  if (r) {
    await prisma.refreshToken.updateMany({ where: { token: r }, data: { revoked: true } });
  }
  res.json({ ok: true });
});

// GET /me - return current user (protected)
router.get('/me', authMiddleware, async (req: any, res) => {
  const id = req.userId as number | undefined;
  if (!id) return res.status(401).json({ error: 'Unauthorized' });
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, username: true, email: true, bio: true, avatarUrl: true, createdAt: true } });
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(user);
});

export default router;
