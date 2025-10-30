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
const PORT = process.env.PORT || 4000;
const server = http_1.default.createServer(app_1.default);
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST']
    }
});
io.on('connection', (socket) => {
    // try to authenticate socket via handshake auth token
    try {
        const token = socket.handshake.auth?.token;
        if (token) {
            const jwt = require('jsonwebtoken');
            const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret');
            const userId = payload.userId;
            if (userId) {
                const room = `user:${userId}`;
                socket.join(room);
                console.log(`Socket ${socket.id} joined room ${room}`);
            }
        }
    }
    catch (err) {
        // invalid token — still allow connection but not joined to user room
    }
    console.log('Socket connected:', socket.id);
    socket.on('disconnect', () => {
        console.log('Socket disconnected:', socket.id);
    });
});
// attach io to app so routes can emit events
app_1.default.set('io', io);
server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});
