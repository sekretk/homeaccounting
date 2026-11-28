import type { ReactNode } from 'react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { ReportTabs } from './tabs';

export default async function ReportsLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();
  return (
    <>
      <PageHeader title="Reports" />
      <ReportTabs />
      {children}
    </>
  );
}
