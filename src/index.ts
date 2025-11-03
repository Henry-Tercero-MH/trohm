import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import app from './app';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from './prismaClient';

const PORT = process.env.PORT || 4000;

// Require JWT_SECRET in production to avoid insecure default
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

const server = http.createServer(app);
// Build whitelist for Socket.IO from FRONTEND_URLS or FRONTEND_URL
const rawFrontend = process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:3000';
const allowedOrigins = rawFrontend.split(',').map(s => s.trim()).filter(Boolean);
console.log('Socket.IO allowed origins:', allowedOrigins);

const io = new Server(server, {
  // increase ping intervals to be more tolerant of slow networks
  pingInterval: 25000,
  pingTimeout: 60000,
  cors: {
    origin: (origin, callback) => {
      // allow non-browser (no origin) requests
      if (!origin) return callback(null, true);
      try {
        const reqHost = new URL(origin).host;
        for (const a of allowedOrigins) {
          let allowedHost = a;
          try {
            if (a.includes('://')) allowedHost = new URL(a).host;
          } catch (e) {
            allowedHost = a;
          }
          if (allowedHost === reqHost) return callback(null, origin);
        }
      } catch (e) {
        console.warn('Socket.IO CORS origin parse failed for', origin, String(e));
      }
      console.warn('Socket.IO CORS denied origin:', origin, 'allowed:', allowedOrigins);
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    credentials: true
  }
});

io.on('connection', (socket) => {
  // try to authenticate socket via handshake auth token
  try {
    const token = socket.handshake.auth?.token as string | undefined;
    console.log(`Socket ${socket.id} handshake token present: ${!!token}`);
    if (token) {
      const payload = jwt.verify(token, process.env.JWT_SECRET as string) as any;
      const userId = payload.userId;
      if (userId) {
        const room = `user:${userId}`;
        socket.join(room);
        console.log(`Socket ${socket.id} joined room ${room}`);
      }
    }
  } catch (err: any) {
    console.log(`Socket ${socket.id} token verification failed:`, err?.message || err);
    // invalid token — still allow connection but not joined to user room
  }

  console.log('Socket connected:', socket.id);
  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', socket.id, 'reason:', reason);
  });
});

// attach io to app so routes can emit events
app.set('io', io);

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

// Graceful shutdown: close server, sockets and Prisma on termination signals
const gracefulShutdown = async (signal: string) => {
  console.log(`Received ${signal}, shutting down gracefully...`);
  try {
    io.close();
    server.close(async (err) => {
      if (err) console.error('Error closing server:', err);
      try {
        await prisma.$disconnect();
        console.log('Prisma disconnected');
      } catch (e) {
        console.error('Error disconnecting Prisma', e);
      }
      process.exit(0);
    });
  } catch (e) {
    console.error('Error during shutdown', e);
    process.exit(1);
  }
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
