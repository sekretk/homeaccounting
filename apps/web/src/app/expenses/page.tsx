import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { expensePage } from '@/lib/expenses/query';
import { ExpensesClient } from './expenses-client';

export const dynamic = 'force-dynamic';

/** Newest expenses first, EXPENSES_PAGE_SIZE at a time; more load on scroll (see lib/config.ts). */
export default async function ExpensesPage() {
  await requireUser();
  const initial = await expensePage();
  return (
    <>
      <PageHeader title="Expenses" />
      <ExpensesClient initial={initial} />
    </>
  );
}
