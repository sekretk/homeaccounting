import { prisma } from '@homeaccounting/db';
import { monthKey, monthStart } from '@/lib/widgets/route';

/** Named categories covering this share of spending are shown; the rest is folded into "Other". */
const COVERAGE = 0.9;
/** Palette limit: at most 7 named categories + "Other" (dataviz: never more than 8 hues). */
const MAX_NAMED = 7;

export type Categories2y = {
  months: string[];
  series: { name: string; values: number[]; other?: boolean }[];
};

/**
 * 24 full months ending with the previous month, coefficient-adjusted, by top-level category.
 * Series are ordered biggest first; the remainder is one "Other" series on top.
 */
export async function loadCategories2y(): Promise<Categories2y> {
  const from = monthStart(-24);
  const to = monthStart();
  const [cats, rows] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true, parentId: true },
    }),
    prisma.$queryRaw<
      { month: string; category_id: number | null; total: string }[]
    >`
      SELECT to_char(date, 'YYYY-MM') AS month, category_id, SUM(amount * coefficient) AS total
      FROM expenses WHERE date >= ${from} AND date < ${to} GROUP BY 1, 2`,
  ]);
  // roll sub-categories up to their top-level parent
  const byId = new Map(cats.map((c) => [c.id, c]));
  const topName = (id: number | null) => {
    let c = id != null ? byId.get(id) : undefined;
    while (c?.parentId != null && byId.has(c.parentId))
      c = byId.get(c.parentId);
    return c?.name ?? 'Uncategorised';
  };
  const months = Array.from({ length: 24 }, (_, i) =>
    monthKey(monthStart(i - 24)),
  );
  const idx = new Map(months.map((m, i) => [m, i]));
  const series = new Map<string, number[]>();
  for (const r of rows) {
    const name = topName(r.category_id);
    if (!series.has(name)) series.set(name, new Array(24).fill(0));
    series.get(name)![idx.get(r.month)!] += Number(r.total);
  }
  const ranked = [...series.entries()]
    .map(([name, values]) => ({
      name,
      values,
      sum: values.reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => b.sum - a.sum);
  const grand = ranked.reduce((s, r) => s + r.sum, 0);
  const named: typeof ranked = [];
  let covered = 0;
  for (const r of ranked) {
    if (covered >= grand * COVERAGE || named.length >= MAX_NAMED) break;
    named.push(r);
    covered += r.sum;
  }
  const rest = ranked.slice(named.length);
  const other = new Array(24).fill(0);
  for (const r of rest) r.values.forEach((v, i) => (other[i] += v));
  return {
    months,
    series: [
      ...named.map(({ name, values }) => ({ name, values })),
      ...(rest.length
        ? [{ name: `Other (${rest.length})`, values: other, other: true }]
        : []),
    ],
  };
}
