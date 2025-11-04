import webpush from 'web-push';
import prisma from './prismaClient';

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const contact = process.env.VAPID_CONTACT || 'mailto:no-reply@localhost';

if (publicKey && privateKey) {
  // use provided contact if present; otherwise use a no-reply placeholder
  webpush.setVapidDetails(contact, publicKey, privateKey);
} else {
  console.warn('[webPush] VAPID keys not configured. Push notifications will be disabled.');
}

export async function sendPushToUser(userId: number, payload: any) {
  if (!publicKey || !privateKey) return;
  try {
    const subs = await prisma.pushSubscription.findMany({ where: { userId } });
    for (const s of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: s.keys as any },
          JSON.stringify(payload)
        );
      } catch (e: any) {
        // If subscription is no longer valid, remove it
        if (e?.statusCode === 410 || e?.statusCode === 404) {
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        } else {
          console.warn('[webPush] send error', e?.message || e);
        }
      }
    }
  } catch (e) {
    console.error('[webPush] error sending push', e);
  }
}

export default webpush;
