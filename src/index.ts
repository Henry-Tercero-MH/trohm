import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import app from './app';
import { Server } from 'socket.io';

const PORT = process.env.PORT || 4000;

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  // try to authenticate socket via handshake auth token
  try {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      const jwt = require('jsonwebtoken');
      const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
      const userId = payload.userId;
      if (userId) {
        const room = `user:${userId}`;
        socket.join(room);
        console.log(`Socket ${socket.id} joined room ${room}`);
      }
    }
  } catch (err) {
    // invalid token — still allow connection but not joined to user room
  }

  console.log('Socket connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

// attach io to app so routes can emit events
app.set('io', io);

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
