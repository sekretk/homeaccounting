import type { ReactNode } from 'react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { AdminTabs } from './tabs';

/** Admin: every dictionary used by expenses, incomes and the garage, in one place. */
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Admin"
        description="Dictionaries for expenses, incomes and the garage"
      />
      <AdminTabs />
      {children}
    </>
  );
}
