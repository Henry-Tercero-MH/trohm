"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendPushToUser = sendPushToUser;
const web_push_1 = __importDefault(require("web-push"));
const prismaClient_1 = __importDefault(require("./prismaClient"));
const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const contact = process.env.VAPID_CONTACT || 'mailto:no-reply@localhost';
if (publicKey && privateKey) {
    // use provided contact if present; otherwise use a no-reply placeholder
    web_push_1.default.setVapidDetails(contact, publicKey, privateKey);
}
else {
    console.warn('[webPush] VAPID keys not configured. Push notifications will be disabled.');
}
async function sendPushToUser(userId, payload) {
    if (!publicKey || !privateKey)
        return;
    try {
        const subs = await prismaClient_1.default.pushSubscription.findMany({ where: { userId } });
        for (const s of subs) {
            try {
                await web_push_1.default.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload));
            }
            catch (e) {
                // If subscription is no longer valid, remove it
                if (e?.statusCode === 410 || e?.statusCode === 404) {
                    await prismaClient_1.default.pushSubscription.delete({ where: { id: s.id } }).catch(() => { });
                }
                else {
                    console.warn('[webPush] send error', e?.message || e);
                }
            }
        }
    }
    catch (e) {
        console.error('[webPush] error sending push', e);
    }
}
exports.default = web_push_1.default;
