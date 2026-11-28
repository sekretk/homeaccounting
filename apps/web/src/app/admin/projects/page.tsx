import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { projectColor } from '@/lib/colors';
import { ProjectsTable, type ProjectRow } from './projects-table';

export const dynamic = 'force-dynamic';

/** Projects as a two-level table (root + sub-projects), edited inline. */
export default async function ProjectsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const showFinished = (await searchParams).show === 'all';
  const projects = await prisma.project.findMany({
    include: { _count: { select: { expenses: true, children: true } } },
  });
  const rows: ProjectRow[] = projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    parentId: p.parentId,
    color: projectColor(p),
    finished: !!p.finishedAt,
    expenses: p._count.expenses,
    hasChildren: p._count.children > 0,
  }));
  const finished = rows.filter((r) => r.finished).length;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {rows.length - finished} active · {finished} finished · two levels:
          project and sub-project · click a color dot to switch it
        </span>
        <Link
          className="underline"
          href={showFinished ? '/admin/projects' : '/admin/projects?show=all'}
        >
          {showFinished ? 'Hide finished' : 'Show finished'}
        </Link>
      </div>
      <ProjectsTable rows={rows} showFinished={showFinished} />
    </>
  );
}
