import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { WidgetGrid } from '@/widgets/registry';

export const dynamic = 'force-dynamic';

/** Overview = a grid of independent widgets, each loading from its own /api/widgets/<id>. */
export default async function Overview() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Overview"
        actions={
          <Button asChild>
            <Link href="/expenses">
              <Plus /> Add expense
            </Link>
          </Button>
        }
      />
      <WidgetGrid />
    </>
  );
}
