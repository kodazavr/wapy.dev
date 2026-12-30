'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/prisma';
import { useAuthServer } from '@/lib/auth-server';
import {
  SchemaSubscriptionId,
  SchemaSubscriptionPrice,
  SchemaSubscriptionEdit,
} from '@/components/subscriptions/schema';
import { SubscriptionGetNextNotificationDate, SubscriptionGetNextPaymentDate } from '@/components/subscriptions/lib';
import { subYears } from 'date-fns';

export const SubscriptionGet = async (subscriptionId, userId) => {
  if (!subscriptionId) {
    return null;
  }

  const parsedData = SchemaSubscriptionId.safeParse({id: subscriptionId, userId: userId});
  if (!parsedData?.success || !parsedData?.data || parsedData?.data?.id !== subscriptionId || parsedData?.data?.userId !== userId) {
    return null;
  }

  const subscription = await db.orm.public.Subscription
    .where({ id: subscriptionId, userId })
    .select(
      'id', 'name', 'logo', 'enabled', 'price', 'currency', 'paymentDate', 'untilDate',
      'timezone', 'cycle', 'url', 'notes', 'notifications', 'nextNotificationTime',
      'nextNotificationDetails', 'createdAt', 'updatedAt',
    )
    .include('categories', (related) => related.select('id', 'name', 'color'))
    .include('paymentMethods', (related) => related.select('id', 'name', 'icon'))
    .first();

  if (!subscription) {
    return null;
  }

  return subscription;
}

export const SubscriptionGetPastPaymentsStats = async (subscriptionId, userId) => {
  if (!subscriptionId) {
    return null;
  }

  const parsedData = SchemaSubscriptionId.safeParse({id: subscriptionId, userId: userId});
  if (!parsedData?.success || !parsedData?.data || parsedData?.data?.id !== subscriptionId || parsedData?.data?.userId !== userId) {
    return null;
  }

  const rightNow = new Date();
  const payments = db.orm.public.PastPayment.where({ subscriptionId, userId });
  const [total, thisYear, lastPayments] = await Promise.all([
    payments.groupBy('currency').aggregate((group) => ({ count: group.count(), sum: group.sum('price') })),
    payments
      .where((payment) => payment.paidAt.gte(subYears(rightNow, 1)))
      .where((payment) => payment.paidAt.lt(rightNow))
      .groupBy('currency')
      .aggregate((group) => ({ count: group.count(), sum: group.sum('price') })),
    payments
      .select('price', 'currency', 'paymentDate', 'paidAt')
      .orderBy((payment) => payment.paidAt.desc())
      .limit(20)
      .all(),
  ]);

  return {
    totalCount: total.reduce((sum, item) => sum + item.count, 0),
    total,
    yearCount: thisYear.reduce((sum, item) => sum + item.count, 0),
    year: thisYear,
    lastPayments,
  };
};

export async function SubscriptionActionMarkAsPaid(subscriptionId, userId, price = true) {
  const subscription = await SubscriptionGet(subscriptionId, userId);
  if (!subscription) {
    return false;
  }

  const nextPaymentDate = SubscriptionGetNextPaymentDate(subscription);
  const nextNotificationDate = SubscriptionGetNextNotificationDate({
    ...subscription,
    paymentDate: nextPaymentDate,
  });

  const operations = [
    db.orm.public.Subscription.where({ id: subscription.id, userId }).updateFirst({
      paymentDate: nextPaymentDate ?? subscription.paymentDate,
      enabled: !!nextPaymentDate,
      nextNotificationTime: nextPaymentDate ? nextNotificationDate?.date : null,
      nextNotificationDetails: nextPaymentDate ? nextNotificationDate?.details : {},
    }),
  ];

  if (price) {
    operations.push(
      db.orm.public.PastPayment.create({
        userId,
        subscriptionId: subscription.id,
        price: (typeof price === 'number') ? price : subscription.price,
        currency: subscription.currency,
        paymentDate: subscription.paymentDate,
      })
    );
  }

  const [newSubscription, _pastPayment] = await Promise.allSettled(operations);

  if ( newSubscription?.status !== 'fulfilled' || !newSubscription?.value ) {
    console.warn('Error updating subscription payment date');
    return false;
  }
  return true;
}

export const SubscriptionActionMarkAsPaidSession = async (subscriptionId) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return false;
  }
  return SubscriptionActionMarkAsPaid(subscriptionId, getUserId());
}

export const SubscriptionActionMarkAsPaidSessionWithPrice = async (subscriptionId, price) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return false;
  }

  const parsedData = SchemaSubscriptionPrice.safeParse({price: price});
  if (!parsedData?.success || !parsedData?.data) {
    return false;
  }

  return SubscriptionActionMarkAsPaid(subscriptionId, getUserId(), parsedData.data.price);
}

export const SubscriptionActionMarkAsPaidSessionNoPrice = async (subscriptionId) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return false;
  }

  return SubscriptionActionMarkAsPaid(subscriptionId, getUserId(), false);
}

export async function SubscriptionActionEdit(data) {
  if (!data) {
    return { error: 'No data provided' };
  }

  const parsedData = SchemaSubscriptionEdit.safeParse(data);
  if (!parsedData?.success || !parsedData?.data) {
    return null;
  }

  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    return null;
  }

  // Prepare base subscription data
  const nextNotificationDate = SubscriptionGetNextNotificationDate(parsedData.data);
  const baseSubscriptionData = {
    userId: getUserId(),
    name: parsedData.data.name,
    logo: parsedData.data.logo,
    enabled: parsedData.data.enabled,
    price: parseFloat(parsedData.data.price),
    currency: parsedData.data.currency,
    paymentDate: parsedData.data.paymentDate,
    untilDate: parsedData.data.untilDate,
    timezone: parsedData.data.timezone,
    cycle: parsedData.data.cycle,
    url: parsedData.data.url,
    notes: parsedData.data.notes,
    notifications: parsedData.data.notifications,
    nextNotificationTime: nextNotificationDate ? nextNotificationDate.date : null,
    nextNotificationDetails: nextNotificationDate ? nextNotificationDate.details : {},
  };

  // Validate that all required fields have values
  if (!baseSubscriptionData.name || !baseSubscriptionData.price || !baseSubscriptionData.paymentDate) {
    console.warn('Missing required fields');
    return null;
  }

  const userId = getUserId();
  const saved = await db.transaction(async (tx) => {
    const { Subscription, Category, PaymentMethod } = tx.orm.public;
    const id = parsedData.data.id;
    const subscription = id
      ? await Subscription.where({ id, userId }).updateFirst(baseSubscriptionData)
      : await Subscription.create(baseSubscriptionData);

    if (!subscription) {
      return false;
    }

    const { categories = [], paymentMethods = [] } = parsedData.data;
    const newCategories = categories.filter((category) => !category.id);
    const newMethods = paymentMethods.filter((method) => !method.id);
    const existingCategoryIds = categories.flatMap(({ id }) => id ? [id] : []);
    const existingMethodIds = paymentMethods.flatMap(({ id }) => id ? [id] : []);

    const existingCategories = await Category.where({ userId })
      .where((category) => category.id.in(existingCategoryIds)).select('id').all();
    const existingMethods = await PaymentMethod.where({ userId })
      .where((method) => method.id.in(existingMethodIds)).select('id').all();

    if (existingCategories.length !== new Set(existingCategoryIds).size ||
        existingMethods.length !== new Set(existingMethodIds).size) {
      throw new Error('Invalid subscription category or payment method');
    }

    const createdCategories = newCategories.length ? await Category.createAll(
      newCategories.map(({ name, color }) => ({ name, color, userId })),
      { onConflict: 'skip' },
    ) : [];
    const createdMethods = newMethods.length ? await PaymentMethod.createAll(
      newMethods.map(({ name, icon }) => ({ name, icon, userId })),
      { onConflict: 'skip' },
    ) : [];
    const categoryKeys = [...existingCategories, ...createdCategories].map(({ id }) => ({ id }));
    const methodKeys = [...existingMethods, ...createdMethods].map(({ id }) => ({ id }));

    if (id) {
      await tx.execute(tx.raw.sql`DELETE FROM "public"."_CategoryToSubscription" WHERE "B" = ${id}`.affectedCount().build());
      await tx.execute(tx.raw.sql`DELETE FROM "public"."_PaymentMethodToSubscription" WHERE "B" = ${id}`.affectedCount().build());
    }

    if (categoryKeys.length || methodKeys.length) {
      await Subscription.where({ id: subscription.id, userId }).updateFirst({
        ...(categoryKeys.length ? { categories: (categories) => categories.connect(categoryKeys) } : {}),
        ...(methodKeys.length ? { paymentMethods: (paymentMethods) => paymentMethods.connect(methodKeys) } : {}),
      });
    }
    return true;
  });

  if (!saved) {
    return null;
  }

  revalidatePath('/');
  redirect('/');
  return { success: true };
}

export async function SubscriptionActionDelete(subscriptionId, userId = undefined) {
  if (!userId) {
    const {isAuthenticated, getUserId} = await useAuthServer();
    if (!isAuthenticated()) {
      return false;
    }
    userId = getUserId();
  }

  const subscription = await SubscriptionGet(subscriptionId, userId);
  if (!subscription) {
    return false;
  }

  await db.orm.public.Subscription.where({ id: subscription.id, userId: subscription.userId }).deleteFirst();
  revalidatePath('/');
  redirect('/');
  return { success: true };
}
