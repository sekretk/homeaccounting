import { prisma } from '@homeaccounting/db';
import { monthKey, monthStart } from '@/lib/widgets/route';

export type Expenses2y = {
  months: string[];
  all: number[];
  noProject: number[];
  noProjectAdjusted: number[];
};

/** 24 months incl. the current one: all expenses, expenses without a project, and those × coefficient. */
export async function loadExpenses2y(): Promise<Expenses2y> {
  const rows = await prisma.$queryRaw<
    { month: string; all: string; np: string; npa: string }[]
  >`
    SELECT to_char(date, 'YYYY-MM') AS month,
           SUM(amount) AS all,
           SUM(amount) FILTER (WHERE project_id IS NULL) AS np,
           SUM(amount * coefficient) FILTER (WHERE project_id IS NULL) AS npa
    FROM expenses WHERE date >= ${monthStart(-23)} GROUP BY 1`;
  const by = new Map(rows.map((r) => [r.month, r]));
  const months = Array.from({ length: 24 }, (_, i) =>
    monthKey(monthStart(i - 23)),
  );
  const pick = (k: 'all' | 'np' | 'npa') =>
    months.map((m) => Number(by.get(m)?.[k] ?? 0));
  return {
    months,
    all: pick('all'),
    noProject: pick('np'),
    noProjectAdjusted: pick('npa'),
  };
}
