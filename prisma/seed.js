"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const prismaClient_1 = __importDefault(require("../src/prismaClient"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
async function main() {
    console.log('Seeding database with sample data...');
    // Prevent accidental destructive runs in production: require FORCE_SEED=true
    if (process.env.FORCE_SEED !== 'true') {
        console.log('FORCE_SEED not set to "true". Skipping destructive seed. To run seed set FORCE_SEED=true');
        return;
    }
    // Clear existing (order matters because of FKs)
    await prismaClient_1.default.notification.deleteMany();
    await prismaClient_1.default.message.deleteMany();
    await prismaClient_1.default.like.deleteMany();
    await prismaClient_1.default.comment.deleteMany();
    await prismaClient_1.default.post.deleteMany();
    await prismaClient_1.default.follow.deleteMany();
    await prismaClient_1.default.refreshToken.deleteMany();
    await prismaClient_1.default.user.deleteMany();
    const pwd = await bcryptjs_1.default.hash('password123', 10);
    // Create 10 users
    const users = [];
    for (let i = 1; i <= 10; i++) {
        const u = await prismaClient_1.default.user.create({ data: { username: `user${i}`, email: `user${i}@example.com`, password: pwd, bio: `Bio for user${i}` } });
        users.push(u);
    }
    // Create 10 posts (distributed among users)
    const posts = [];
    for (let i = 1; i <= 10; i++) {
        const author = users[(i - 1) % users.length];
        const p = await prismaClient_1.default.post.create({ data: { authorId: author.id, content: `Sample post ${i} by ${author.username}` } });
        posts.push(p);
    }
    // Create 10 comments (attach to posts)
    const comments = [];
    for (let i = 1; i <= 10; i++) {
        const post = posts[(i - 1) % posts.length];
        const author = users[(i) % users.length];
        const c = await prismaClient_1.default.comment.create({ data: { postId: post.id, authorId: author.id, content: `Comment ${i} on post ${post.id}` } });
        comments.push(c);
    }
    // Create 10 likes (unique pairs)
    for (let i = 1; i <= 10; i++) {
        const post = posts[(i - 1) % posts.length];
        const user = users[(i + 1) % users.length];
        await prismaClient_1.default.like.create({ data: { postId: post.id, userId: user.id } }).catch(() => null);
    }
    // Create 10 follows (random-ish)
    for (let i = 1; i <= 10; i++) {
        const follower = users[(i - 1) % users.length];
        const followed = users[(i) % users.length];
        if (follower.id !== followed.id) {
            await prismaClient_1.default.follow.create({ data: { followerId: follower.id, followedId: followed.id } }).catch(() => null);
        }
    }
    // Messages: 10 messages between users
    for (let i = 1; i <= 10; i++) {
        const sender = users[(i - 1) % users.length];
        const recipient = users[(i + 2) % users.length];
        await prismaClient_1.default.message.create({ data: { senderId: sender.id, recipientId: recipient.id, content: `Message ${i} from ${sender.username} to ${recipient.username}` } });
    }
    // Notifications: create 10 notifications for different users
    for (let i = 1; i <= 10; i++) {
        const user = users[(i - 1) % users.length];
        await prismaClient_1.default.notification.create({ data: { userId: user.id, type: 'seed', payload: { info: `Notification ${i}` } } });
    }
    console.log('Seeding finished. Created 10 users and sample data in posts/comments/likes/follows/messages/notifications. Password for all users: password123');
}
main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prismaClient_1.default.$disconnect(); });
