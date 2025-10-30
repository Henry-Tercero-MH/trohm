"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const app_1 = __importDefault(require("../src/app"));
const prismaClient_1 = __importDefault(require("../src/prismaClient"));
describe('Auth flow', () => {
    beforeAll(async () => {
        await prismaClient_1.default.like.deleteMany();
        await prismaClient_1.default.comment.deleteMany();
        await prismaClient_1.default.post.deleteMany();
        await prismaClient_1.default.user.deleteMany();
    });
    afterAll(async () => {
        await prismaClient_1.default.$disconnect();
    });
    it('registers and logs in a user', async () => {
        const user = { username: 'testuser', email: 'test@example.com', password: 'password123' };
        const reg = await (0, supertest_1.default)(app_1.default).post('/api/auth/register').send(user).expect(200);
        expect(reg.body.username).toBe('testuser');
        const login = await (0, supertest_1.default)(app_1.default).post('/api/auth/login').send({ email: user.email, password: user.password }).expect(200);
        expect(login.body.token).toBeDefined();
    });
});
