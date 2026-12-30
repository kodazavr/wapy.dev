'use server';

import { getTranslations } from 'next-intl/server';
import { withAuth } from '@/lib/with-auth';
import { db } from '@/lib/prisma';
import { SubscriptionReports } from '@/components/subscriptions/reports';
import { paddleGetSession } from '@/lib/paddle/status';
import { SubscriptionGuard } from '@/components/subscription-guard';

const PageReports = async () => {
  const { session, paddleStatus } = await paddleGetSession();

  const subscriptions = await db.orm.public.Subscription
    .where({ userId: session?.user?.id })
    .select('id', 'name', 'logo', 'enabled', 'price', 'currency', 'paymentDate', 'untilDate', 'timezone', 'cycle', 'url', 'notifications')
    .include('categories', (related) => related.select('name', 'color'))
    .include('paymentMethods', (related) => related.select('name', 'icon'))
    .orderBy((row) => row.paymentDate.asc())
    .all();

  return (
    <SubscriptionGuard paddleStatus={paddleStatus}>
      <div className='flex flex-col items-center w-full max-w-3xl gap-4'>
        <SubscriptionReports subscriptions={subscriptions} />
      </div>
    </SubscriptionGuard>
  )
}

export default withAuth(PageReports);

export async function generateMetadata() {
  const t = await getTranslations('pages.reports.meta');
  return {
    title: t('title'),
  };
};