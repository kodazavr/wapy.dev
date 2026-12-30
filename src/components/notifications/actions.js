'use server'

import { useAuthServer } from '@/lib/auth-server';
import { db } from '@/lib/prisma';

export async function PushNotificationSubscribe(subscription) {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const pushSubscription = await db.orm.public.PushSubscription.upsert({
    conflictOn: ['userId', 'endpoint'],
    update: {
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth
    },
    create: {
      userId: getUserId(),
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth
    }
  });

  return pushSubscription ? { success: true } : { success: false };
}

export async function PushNotificationUnsubscribe(endpoint) {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  if (!endpoint) {
    return { success: false };
  }

  await db.orm.public.PushSubscription.where({ userId: getUserId(), endpoint }).deleteAndCount();
  return { success: true };
}

export async function PushNotificationCheckEndpoint(endpoint) {
  if (!endpoint) {
    return { success: false };
  }

  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const pushSubscription = await db.orm.public.PushSubscription.where({ userId: getUserId(), endpoint }).first();

  return pushSubscription ? { success: true } : { success: false };
}

export async function PastNotificationsGetUnread() {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return { notifications: [], unreadCount: 0 };
  }

  const [notifications, { count: unreadCount }] = await Promise.all([
    db.orm.public.PastNotification
      .where({ userId: getUserId() })
      .select('id', 'title', 'message', 'type', 'read', 'createdAt', 'updatedAt')
      .orderBy((row) => row.createdAt.desc())
      .limit(10)
      .all(),
    db.orm.public.PastNotification
      .where({ userId: getUserId(), read: false })
      .aggregate((aggregate) => ({ count: aggregate.count() })),
  ]);

  return {
    notifications: notifications || [],
    unreadCount: unreadCount || 0
  };
}

export async function PastNotificationsMarkAsRead(id) {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return { success: false };
  }

  await db.orm.public.PastNotification.where({ id, userId: getUserId() }).deleteFirst();

  return { success: true };
}

export async function PastNotificationsMarkAllAsRead() {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return { success: false };
  }

  await db.orm.public.PastNotification.where({ userId: getUserId() }).deleteAndCount();

  return { success: true };
}
