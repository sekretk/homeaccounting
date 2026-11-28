import { prisma } from '@homeaccounting/db';

export type ProjectStats = {
  total: number;
  gross: number;
  count: number;
  first: Date | null;
  last: Date | null;
};

const empty = (): ProjectStats => ({
  total: 0,
  gross: 0,
  count: 0,
  first: null,
  last: null,
});

const merge = (a: ProjectStats, b: ProjectStats): ProjectStats => ({
  total: a.total + b.total,
  gross: a.gross + b.gross,
  count: a.count + b.count,
  first: !a.first || (b.first && b.first < a.first) ? b.first : a.first,
  last: !a.last || (b.last && b.last > a.last) ? b.last : a.last,
});

/**
 * Per-project expense stats. `own` = expenses directly on the project,
 * `rollup` = project + all sub-projects. total is coefficient-adjusted, gross is the raw sum.
 */
export async function projectStats() {
  const [projects, rows] = await Promise.all([
    prisma.project.findMany(),
    prisma.$queryRaw<
      {
        project_id: number;
        total: string;
        gross: string;
        count: bigint;
        first: Date;
        last: Date;
      }[]
    >`
      SELECT project_id, SUM(amount * coefficient) AS total, SUM(amount) AS gross,
             COUNT(*) AS count, MIN(date) AS first, MAX(date) AS last
      FROM expenses WHERE project_id IS NOT NULL GROUP BY project_id`,
  ]);
  const own = new Map<number, ProjectStats>(
    rows.map((r) => [
      r.project_id,
      {
        total: Number(r.total),
        gross: Number(r.gross),
        count: Number(r.count),
        first: r.first,
        last: r.last,
      },
    ]),
  );
  const children = new Map<number, number[]>();
  for (const p of projects)
    if (p.parentId != null)
      children.set(p.parentId, [...(children.get(p.parentId) ?? []), p.id]);

  const rollup = new Map<number, ProjectStats>();
  const visiting = new Set<number>();
  const calc = (id: number): ProjectStats => {
    if (rollup.has(id)) return rollup.get(id)!;
    if (visiting.has(id)) return empty(); // defensive: cycle
    visiting.add(id);
    const s = (children.get(id) ?? [])
      .map(calc)
      .reduce(merge, own.get(id) ?? empty());
    rollup.set(id, s);
    return s;
  };
  projects.forEach((p) => calc(p.id));
  return { projects, own, rollup };
}

/** "Freshness": date of the latest expense in the subtree, else when the project was created. */
export const freshness = (s: ProjectStats | undefined, createdAt: Date) =>
  (s?.last ?? createdAt).getTime();
