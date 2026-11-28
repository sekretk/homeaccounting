import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { incomePage } from '@/lib/incomes/query';
import { IncomesClient } from './incomes-client';

export const dynamic = 'force-dynamic';

/** Newest incomes first, loaded in chunks on scroll (same size as expenses, lib/config.ts). */
export default async function IncomesPage() {
  await requireUser();
  const initial = await incomePage();
  return (
    <>
      <PageHeader title="Incomes" />
      <IncomesClient initial={initial} />
    </>
  );
}
