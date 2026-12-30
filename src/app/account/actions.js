'use server';

import { getTranslations } from 'next-intl/server';
import { useAuthServer } from '@/lib/auth-server';
import { db } from '@/lib/prisma';
import { z } from 'zod';
import { DefaultCategories } from '@/config/categories';
import { DefaultPaymentMethods } from '@/config/payment-methods';
import {
  SendWebhook,
  SendNtfy,
  SendDiscord,
  SendSlack,
} from '@/components/subscriptions/external-services';
import {
  SchemaCategoryId,
  SchemaCategory,
  SchemaPaymentMethodId,
  SchemaPaymentMethod,
  SchemaTimezone,
  SchemaCurrency,
  SchemaUserNotifications,
  SchemaUserName,
  SchemaNtfyService,
  SchemaWebhookService,
  SchemaDiscordService,
  SchemaSlackService,
} from './schema';
import { siteConfig } from '@/components/config';

export const UserLoadDefaultCategories = async () => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const createdCategories = await db.orm.public.Category
    .createAll(Object.entries(DefaultCategories).map(([name, color]) => ({
      userId: getUserId(),
      name: name,
      color: color
    })), { onConflict: 'skip' });

  if (!createdCategories) {
    throw new Error('Failed to create default categories');
  }

  return createdCategories.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
  })).sort((a, b) => a.name.localeCompare(b.name));
};

export const UserRemoveCategory = async (id) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaCategoryId.parse({ id: id });
  if (!validatedData) {
    throw new Error('Invalid category id');
  }

  const deletedCategory = await db.orm.public.Category.where({ id: validatedData.id, userId: getUserId() }).deleteFirst();

  if (!deletedCategory) {
    throw new Error('Failed to delete category');
  }

  return {
    id: deletedCategory.id,
  };
};

export const UserSaveCategory = async (category) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const userId = getUserId();
  const schema = category.id !== null ? z.intersection(
    SchemaCategoryId,
    SchemaCategory,
  ) : SchemaCategory;
  const validatedData = schema.parse(category);
  if (!validatedData) {
    throw new Error('Invalid category data');
  }

  const updatedCategory = validatedData.id ?
    await db.orm.public.Category.where({ id: validatedData.id, userId }).updateFirst(validatedData) :
    await db.orm.public.Category.create({ ...validatedData, userId });

  if (!updatedCategory) {
    throw new Error('Failed to update category');
  }

  return {
    id: updatedCategory.id,
    name: updatedCategory.name,
    color: updatedCategory.color
  };
};

export const UserLoadDefaultPaymentMethods = async () => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const createdPaymentMethods = await db.orm.public.PaymentMethod
    .createAll(Object.entries(DefaultPaymentMethods).map(([name, icon]) => ({
      userId: getUserId(),
      name: name,
      icon: icon
    })), { onConflict: 'skip' });

  if (!createdPaymentMethods) {
    throw new Error('Failed to create default payment methods');
  }

  return createdPaymentMethods.map((paymentMethod) => ({
    id: paymentMethod.id,
    name: paymentMethod.name,
    icon: paymentMethod.icon,
  })).sort((a, b) => a.name.localeCompare(b.name));
};

export const UserRemovePaymentMethod = async (id) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaPaymentMethodId.parse({ id: id });
  if (!validatedData) {
    throw new Error('Invalid payment method id');
  }

  const deletedPaymentMethod = await db.orm.public.PaymentMethod.where({ id: validatedData.id, userId: getUserId() }).deleteFirst();

  if (!deletedPaymentMethod) {
    throw new Error('Failed to delete payment method');
  }

  return {
    id: deletedPaymentMethod.id,
  };
};

export const UserSavePaymentMethod = async (paymentMethod) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const userId = getUserId();
  const schema = paymentMethod.id !== null ? z.intersection(
    SchemaPaymentMethodId,
    SchemaPaymentMethod,
  ) : SchemaPaymentMethod;
  const validatedData = schema.parse(paymentMethod);
  if (!validatedData) {
    throw new Error('Invalid payment method data');
  }

  const updatedPaymentMethod = validatedData.id ?
    await db.orm.public.PaymentMethod.where({ id: validatedData.id, userId }).updateFirst(validatedData) :
    await db.orm.public.PaymentMethod.create({ ...validatedData, userId });

  if (!updatedPaymentMethod) {
    throw new Error('Failed to update payment method');
  }

  return {
    id: updatedPaymentMethod.id,
    name: updatedPaymentMethod.name,
    icon: updatedPaymentMethod.icon
  };
};

export const UserUpdateTimezone = async (timezone) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaTimezone.parse(timezone);
  if (!validatedData) {
    throw new Error('Invalid timezone data');
  }

  const updated = await db.orm.public.User.where({ id: getUserId() }).updateFirst({ timezone: validatedData });

  if (!updated) {
    return { success: false, timezone: validatedData };
  }

  return { success: true, timezone: updated.timezone };
};

export const UserUpdateCurrency = async (currency) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaCurrency.parse(currency);
  if (!validatedData) {
    throw new Error('Invalid currency data');
  }

  const updated = await db.orm.public.User.where({ id: getUserId() }).updateFirst({ currency: validatedData });

  if (!updated) {
    return { success: false, currency: validatedData };
  }

  return { success: true, currency: updated.currency };
};

export const UserUpdateNotifications = async (notifications) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaUserNotifications.parse(notifications);
  if (!validatedData) {
    throw new Error('Invalid notifications data');
  }

  const updated = await db.orm.public.User.where({ id: getUserId() }).updateFirst({
    notifications: validatedData.map(notification => {
      if (notification.due === 0 && notification.time !== 'INSTANT') {
        return {
          ...notification,
          time: 'INSTANT'
        };
      }
      return notification;
    }),
  });

  if (!updated) {
    return { success: false, notifications: validatedData };
  }

  return { success: true, notifications: updated.notifications };
};

export const UserUpdateName = async (name) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const validatedData = SchemaUserName.parse(name);
  if (!validatedData) {
    throw new Error('Invalid name data');
  }

  const updated = await db.orm.public.User.where({ id: getUserId() }).updateFirst({ name: validatedData });

  if (!updated) {
    return { success: false, name: validatedData };
  }

  return { success: true, name: updated.name };
};

export const UserExportData = async () => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const user = await db.orm.public.User
    .where({ id: getUserId() })
    .select('name', 'timezone', 'currency', 'notifications')
    .include('categories', (related) => related.select('name', 'color'))
    .include('paymentMethods', (related) => related.select('name', 'icon'))
    .include('subscriptions', (subscriptions) => subscriptions
      .select(
        'name', 'logo', 'enabled', 'price', 'currency', 'paymentDate', 'untilDate',
        'timezone', 'cycle', 'url', 'notes', 'notifications',
      )
      .include('categories', (categories) => categories.select('name', 'color'))
      .include('paymentMethods', (methods) => methods.select('name', 'icon')))
    .first();

  return {
    user: {
      timezone: user.timezone,
      currency: user.currency,
      notifications: user.notifications,
      name: user?.name || '',
    },
    categories: user.categories,
    paymentMethods: user.paymentMethods,
    subscriptions: user.subscriptions,
  };
};

export const UserSaveNtfy = async (config) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const result = SchemaNtfyService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;

  const userId = getUserId();

  // Use Prisma transaction
  const updated = await db.transaction(async (tx) => {
    // Get current user data
    const user = await tx.orm.public.User
      .where({ id: userId })
      .select('externalServices')
      .forUpdate()
      .first();

    const currentServices = user?.externalServices || {};

    return await tx.orm.public.User.where({ id: userId }).updateFirst({
      externalServices: {
        ...currentServices,
        ntfy: validatedData.enabled === false
          // If only disabling, just set enabled to false
          ? {
              ...(currentServices.ntfy || {}),
              enabled: false,
            }
          : {
              ...validatedData,
              // Change token if necessary (full of *, since it's hidden on client component)
              token: (validatedData.token && validatedData.token.match(/^\*+$/))
                ? currentServices?.ntfy?.token
                : validatedData.token,
          },
      },
    });
  });

  return { success: !!updated };
};

export const UserTestNtfy = async (config) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const result = SchemaNtfyService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;

  // If token is all asterisks, get the real token from database
  if (validatedData.token && validatedData.token.match(/^\*+$/)) {
    const user = await db.orm.public.User
      .where({ id: getUserId() })
      .select('externalServices')
      .first();

    const storedToken = user?.externalServices?.ntfy?.token;
    if (storedToken) {
      validatedData.token = storedToken;
    } else {
      delete validatedData.token;
    }
  }

  const t = await getTranslations('pages.account.externalServices.testNotification');
  const tCommon = await getTranslations('common');

  const success = await SendNtfy(validatedData, {
    title: t('title', { siteName: siteConfig.name }),
    message: t('message', { siteName: siteConfig.name, service: 'ntfy' }),
    actions: [
      {
        action: 'view',
        label: tCommon('view'),
        url: siteConfig.url,
        clear: true
      }
    ]
  });

  return { success: success };
};

export const UserSaveWebhook = async (config) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const result = SchemaWebhookService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;

  const userId = getUserId();

  // Use Prisma transaction
  const updated = await db.transaction(async (tx) => {
    // Get current user data
    const user = await tx.orm.public.User
      .where({ id: userId })
      .select('externalServices')
      .forUpdate()
      .first();

    const currentServices = user?.externalServices || {};

    return await tx.orm.public.User.where({ id: userId }).updateFirst({
      externalServices: {
        ...currentServices,
        webhook: validatedData.enabled === false
          // If only disabling, just set enabled to false
          ? {
              ...(currentServices.webhook || {}),
              enabled: false,
            }
          : validatedData,
      },
    });
  });

  return { success: !!updated };
};

export const UserTestWebhook = async (config) => {
  const result = SchemaWebhookService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;
  const t = await getTranslations('pages.account.externalServices.testNotification');

  const success = await SendWebhook(
    validatedData.url,
    {
      event: 'test-notification',
      title: t('title', { siteName: siteConfig.name }),
      message: t('message', { siteName: siteConfig.name, service: 'webhook' }),
      tags: ['wapy.dev'],
      timestamp: new Date().toISOString(),
    }
  );

  return { success: success };
};

export const UserSaveDiscord = async (config) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const result = SchemaDiscordService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;

  const userId = getUserId();

  // Use Prisma transaction
  const updated = await db.transaction(async (tx) => {
    // Get current user data
    const user = await tx.orm.public.User
      .where({ id: userId })
      .select('externalServices')
      .forUpdate()
      .first();

    const currentServices = user?.externalServices || {};

    return await tx.orm.public.User.where({ id: userId }).updateFirst({
      externalServices: {
        ...currentServices,
        discord: validatedData.enabled === false
          // If only disabling, just set enabled to false
          ? {
              ...(currentServices.discord || {}),
              enabled: false,
            }
          : validatedData,
      },
    });
  });

  return { success: !!updated };
};

export const UserTestDiscord = async (config) => {
  const result = SchemaDiscordService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }

  const t = await getTranslations('pages.account.externalServices.testNotification');
  const tExternal = await getTranslations('notifications.externalServices');
  const tPayment = await getTranslations('notifications.subscription.payment');

  const success = await SendDiscord(
    result.data,
    {
      title: t('title', { siteName: siteConfig.name }),
      message: t('message', { siteName: siteConfig.name, service: 'Discord' }),
      translations: {
        header: tExternal('header', { siteName: siteConfig.name }),
        paymentQuestion: tExternal('paymentQuestion'),
        markAsPaid: tPayment('markAsPaid'),
        viewDetails: tExternal('viewDetails'),
        visitDashboard: tExternal('visitDashboard'),
        footer: tExternal('footer', { siteName: siteConfig.name }),
      },
    }
  );

  return { success: success };
};

export const UserSaveSlack = async (config) => {
  const {isAuthenticated, getUserId} = await useAuthServer();
  if (!isAuthenticated()) {
    throw new Error('Unauthorized');
  }

  const result = SchemaSlackService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }
  const validatedData = result.data;

  const userId = getUserId();

  // Use Prisma transaction
  const updated = await db.transaction(async (tx) => {
    // Get current user data
    const user = await tx.orm.public.User
      .where({ id: userId })
      .select('externalServices')
      .forUpdate()
      .first();

    const currentServices = user?.externalServices || {};

    return await tx.orm.public.User.where({ id: userId }).updateFirst({
      externalServices: {
        ...currentServices,
        slack: validatedData.enabled === false
          // If only disabling, just set enabled to false
          ? {
              ...(currentServices.slack || {}),
              enabled: false,
            }
          : validatedData,
      },
    });
  });

  return { success: !!updated };
};

export const UserTestSlack = async (config) => {
  const result = SchemaSlackService.safeParse(config);
  if (!result.success) {
    return { success: false };
  }

  const t = await getTranslations('pages.account.externalServices.testNotification');
  const tExternal = await getTranslations('notifications.externalServices');
  const tPayment = await getTranslations('notifications.subscription.payment');

  const success = await SendSlack(
    result.data,
    {
      title: t('title', { siteName: siteConfig.name }),
      message: t('message', { siteName: siteConfig.name, service: 'Slack' }),
      translations: {
        header: tExternal('header', { siteName: siteConfig.name }),
        markAsPaid: tPayment('markAsPaid'),
        visitDashboard: tExternal('visitDashboard'),
        footer: tExternal('footer', { siteName: siteConfig.name }),
      },
    }
  );

  return { success: success };
};