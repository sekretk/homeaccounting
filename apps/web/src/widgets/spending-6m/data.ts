import { prisma } from '@homeaccounting/db';
import { monthKey, monthStart } from '@/lib/widgets/route';

export type Spending6m = { months: { month: string; total: number }[] };

/** Coefficient-adjusted spending of the last 6 months including the current one (oldest first). */
export async function loadSpending6m(): Promise<Spending6m> {
  const rows = await prisma.$queryRaw<{ month: string; total: string }[]>`
    SELECT to_char(date, 'YYYY-MM') AS month, SUM(amount * coefficient) AS total
    FROM expenses WHERE date >= ${monthStart(-5)} GROUP BY 1`;
  const by = new Map(rows.map((r) => [r.month, Number(r.total)]));
  return {
    months: Array.from({ length: 6 }, (_, i) => {
      const k = monthKey(monthStart(i - 5));
      return { month: k, total: by.get(k) ?? 0 };
    }),
  };
}
