import { prisma } from '@homeaccounting/db';
import { ACTIVITY_WINDOW_MONTHS } from '@/lib/activity';
import { monthStart } from '@/lib/widgets/route';

export type TopCategories = {
  months: number;
  categories: { id: number; name: string; total: number; count: number }[];
};

/** 6 categories with the most expenses in the last few months (coefficient-adjusted spend shown). */
export async function loadTopCategories(): Promise<TopCategories> {
  const rows = await prisma.$queryRaw<
    { id: number; name: string; total: string; count: bigint }[]
  >`SELECT c.id, c.name, SUM(e.amount * e.coefficient) AS total, COUNT(*) AS count
      FROM expenses e JOIN categories c ON c.id = e.category_id
     WHERE e.date >= ${monthStart(-(ACTIVITY_WINDOW_MONTHS - 1))}
     GROUP BY c.id, c.name
     ORDER BY count DESC, total DESC
     LIMIT 6`;
  return {
    months: ACTIVITY_WINDOW_MONTHS,
    categories: rows.map((r) => ({
      id: r.id,
      name: r.name,
      total: Number(r.total),
      count: Number(r.count),
    })),
  };
}
