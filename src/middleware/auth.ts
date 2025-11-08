import jwt from 'jsonwebtoken';
import { RequestHandler } from 'express';
import prisma from '../prismaClient';

export const authMiddleware: RequestHandler = async (req: any, res, next) => {
  const auth = req.headers.authorization as string | undefined;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    req.userId = payload.userId;
    
    // Update user's online status and lastSeen timestamp
    // Fire and forget - don't wait for this to complete
    prisma.user.update({
      where: { id: payload.userId },
      data: { 
        isOnline: true, 
        lastSeen: new Date() 
      }
    }).catch(() => {
      // Ignore errors - this is non-critical
    });
    
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

export default authMiddleware;
