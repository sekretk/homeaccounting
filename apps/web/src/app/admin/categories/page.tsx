import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { TwoLevelTable, type TreeRow } from '@/components/two-level-table';
import { activity, orderTree } from '@/lib/activity';
import {
  createCategory,
  deleteCategory,
  toggleCategoryArchived,
  updateCategoryField,
} from './actions';

export const dynamic = 'force-dynamic';

/** Categories as a two-level table (root + sub-categories), edited inline, most active first. */
export default async function CategoriesAdmin({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const showArchived = (await searchParams).show === 'all';
  const [projects, act] = await Promise.all([
    prisma.category.findMany({
      include: { _count: { select: { expenses: true, children: true } } },
    }),
    activity('expenses.category_id'),
  ]);
  const rows: TreeRow[] = orderTree(projects, act).map((p) => ({
    id: p.id,
    name: p.name,
    parentId: p.parentId,
    closed: p.archived,
    uses: p._count.expenses,
    hasChildren: p._count.children > 0,
  }));
  const archived = rows.filter((r) => r.closed).length;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {rows.length - archived} active · {archived} archived · most used in
          the last 3 months first · archived ones are hidden from pickers
        </span>
        <Link
          className="underline"
          href={
            showArchived ? '/admin/categories' : '/admin/categories?show=all'
          }
        >
          {showArchived ? 'Hide archived' : 'Show archived'}
        </Link>
      </div>
      <TwoLevelTable
        rows={rows}
        showClosed={showArchived}
        cfg={{
          noun: 'category',
          closeVerb: 'archive',
          usesLabel: 'Expenses',
        }}
        actions={{
          create: createCategory,
          update: updateCategoryField,
          toggleClosed: toggleCategoryArchived,
          remove: deleteCategory,
        }}
      />
    </>
  );
}
