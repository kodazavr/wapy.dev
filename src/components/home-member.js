'use server';

import { db } from '@/lib/prisma';
import { withAuth } from '@/lib/with-auth';
import { SubscriptionList } from '@/components/subscriptions/list';

const HomeMember = async ({ userId, externalServices }) => {
  const subscriptions = await db.orm.public.Subscription
    .where({ userId })
    .select(
      'id', 'name', 'logo', 'enabled', 'price', 'currency', 'paymentDate', 'untilDate',
      'timezone', 'cycle', 'url', 'notes', 'notifications', 'nextNotificationTime',
      'nextNotificationDetails', 'createdAt', 'updatedAt',
    )
    .include('categories', (categories) => categories.select('id', 'name', 'color'))
    .include('paymentMethods', (methods) => methods.select('id', 'name', 'icon'))
    .include('pastPayments', (payments) => payments.count())
    .orderBy([
      (subscription, { fns }) => fns.raw`CAST(${subscription.enabled} AS integer)`.returns('pg/int4@1').desc(),
      (subscription) => subscription.paymentDate.asc(),
    ])
    .all();

  return (
    <div className='flex flex-col items-center w-full max-w-3xl gap-4'>
      <SubscriptionList subscriptions={subscriptions} externalServices={externalServices} />
    </div>
  );
};

export default withAuth(HomeMember);
