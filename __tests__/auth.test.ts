import request from 'supertest';
import app from '../src/app';
import prisma from '../src/prismaClient';

describe('Auth flow', () => {
  beforeAll(async () => {
    await prisma.like.deleteMany();
    await prisma.comment.deleteMany();
    await prisma.post.deleteMany();
    await prisma.user.deleteMany();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers and logs in a user', async () => {
    const user = { username: 'testuser', email: 'test@example.com', password: 'password123' };
    const reg = await request(app).post('/api/auth/register').send(user).expect(200);
    expect(reg.body.username).toBe('testuser');
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password }).expect(200);
    expect(login.body.token).toBeDefined();
  });
});
