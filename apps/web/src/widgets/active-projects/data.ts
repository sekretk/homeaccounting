import { prisma } from '@homeaccounting/db';
import { projectColor } from '@/lib/colors';
import { freshness, projectStats } from '@/lib/project-stats';
import { monthStart } from '@/lib/widgets/route';

export type ActiveProjects = {
  projects: {
    id: number;
    name: string;
    color: string;
    total: number;
    thisMonth: number;
    last: string | null;
  }[];
};

/** 6 most active projects (latest expense first) that already have spending. Totals include sub-projects. */
export async function loadActiveProjects(): Promise<ActiveProjects> {
  const { projects, rollup } = await projectStats();
  const top = projects
    .filter((p) => !p.finishedAt && (rollup.get(p.id)?.total ?? 0) > 0)
    .sort(
      (a, b) =>
        freshness(rollup.get(b.id), b.createdAt) -
        freshness(rollup.get(a.id), a.createdAt),
    )
    .slice(0, 6);
  const month = await prisma.$queryRaw<{ project_id: number; total: string }[]>`
    SELECT project_id, SUM(amount * coefficient) AS total FROM expenses
    WHERE project_id = ANY(${top.map((p) => p.id)}::int[]) AND date >= ${monthStart()} GROUP BY project_id`;
  const thisMonth = new Map(month.map((m) => [m.project_id, Number(m.total)]));
  return {
    projects: top.map((p) => ({
      id: p.id,
      name: p.name,
      color: projectColor(p),
      total: rollup.get(p.id)!.total,
      thisMonth: thisMonth.get(p.id) ?? 0,
      last: rollup.get(p.id)?.last?.toISOString().slice(0, 10) ?? null,
    })),
  };
}
