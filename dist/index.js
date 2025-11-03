"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const http_1 = __importDefault(require("http"));
const app_1 = __importDefault(require("./app"));
const socket_io_1 = require("socket.io");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const prismaClient_1 = __importDefault(require("./prismaClient"));
const PORT = process.env.PORT || 4000;
// Require JWT_SECRET in production to avoid insecure default
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in production');
}
const server = http_1.default.createServer(app_1.default);
// Build whitelist for Socket.IO from FRONTEND_URLS or FRONTEND_URL
const rawFrontend = process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:3000';
const allowedOrigins = rawFrontend.split(',').map(s => s.trim()).filter(Boolean);
console.log('Socket.IO allowed origins:', allowedOrigins);
const io = new socket_io_1.Server(server, {
    // increase ping intervals to be more tolerant of slow networks
    pingInterval: 25000,
    pingTimeout: 60000,
    cors: {
        origin: (origin, callback) => {
            // allow non-browser (no origin) requests
            if (!origin)
                return callback(null, true);
            try {
                const reqHost = new URL(origin).host;
                for (const a of allowedOrigins) {
                    let allowedHost = a;
                    try {
                        if (a.includes('://'))
                            allowedHost = new URL(a).host;
                    }
                    catch (e) {
                        allowedHost = a;
                    }
                    if (allowedHost === reqHost)
                        return callback(null, origin);
                }
            }
            catch (e) {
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
        const token = socket.handshake.auth?.token;
        console.log(`Socket ${socket.id} handshake token present: ${!!token}`);
        if (token) {
            const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            const userId = payload.userId;
            if (userId) {
                const room = `user:${userId}`;
                socket.join(room);
                console.log(`Socket ${socket.id} joined room ${room}`);
            }
        }
    }
    catch (err) {
        console.log(`Socket ${socket.id} token verification failed:`, err?.message || err);
        // invalid token — still allow connection but not joined to user room
    }
    console.log('Socket connected:', socket.id);
    socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', socket.id, 'reason:', reason);
    });
});
// attach io to app so routes can emit events
app_1.default.set('io', io);
server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});
// Graceful shutdown: close server, sockets and Prisma on termination signals
const gracefulShutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    try {
        io.close();
        server.close(async (err) => {
            if (err)
                console.error('Error closing server:', err);
            try {
                await prismaClient_1.default.$disconnect();
                console.log('Prisma disconnected');
            }
            catch (e) {
                console.error('Error disconnecting Prisma', e);
            }
            process.exit(0);
        });
    }
    catch (e) {
        console.error('Error during shutdown', e);
        process.exit(1);
    }
};
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
