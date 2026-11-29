import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { TwoLevelTable, type TreeRow } from '@/components/two-level-table';
import { activity, orderTree } from '@/lib/activity';
import { projectColor } from '@/lib/colors';
import {
  createProject,
  deleteProject,
  toggleProjectFinished,
  updateProjectField,
} from './actions';

export const dynamic = 'force-dynamic';

/** Projects as a two-level table (root + sub-projects), edited inline, most active first. */
export default async function ProjectsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const showFinished = (await searchParams).show === 'all';
  const [projects, act] = await Promise.all([
    prisma.project.findMany({
      include: { _count: { select: { expenses: true, children: true } } },
    }),
    activity('expenses.project_id'),
  ]);
  const rows: TreeRow[] = orderTree(projects, act).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    parentId: p.parentId,
    color: projectColor(p),
    closed: !!p.finishedAt,
    uses: p._count.expenses,
    hasChildren: p._count.children > 0,
  }));
  const finished = rows.filter((r) => r.closed).length;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {rows.length - finished} active · {finished} finished · most used in
          the last 3 months first · finished ones are hidden from pickers
        </span>
        <Link
          className="underline"
          href={showFinished ? '/admin/projects' : '/admin/projects?show=all'}
        >
          {showFinished ? 'Hide finished' : 'Show finished'}
        </Link>
      </div>
      <TwoLevelTable
        rows={rows}
        showClosed={showFinished}
        cfg={{
          noun: 'project',
          colorKind: 'projects',
          withDescription: true,
          closeVerb: 'finish',
          usesLabel: 'Expenses',
          usesHrefPrefix: '/reports/projects/',
        }}
        actions={{
          create: createProject,
          update: updateProjectField,
          toggleClosed: toggleProjectFinished,
          remove: deleteProject,
        }}
      />
    </>
  );
}
