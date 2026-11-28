import { prisma } from '@homeaccounting/db';
import { monthStart } from '@/lib/widgets/route';

export type AvgIncome = {
  average12: number;
  previous12: number;
  thisMonth: number;
  months: number;
};

/** Average monthly income (₽) over the last 12 full months, vs the 12 before, plus this month so far. */
export async function loadAvgIncome(): Promise<AvgIncome> {
  const sum = async (from: Date, to: Date) =>
    Number(
      (
        await prisma.income.aggregate({
          where: { date: { gte: from, lt: to } },
          _sum: { amountRub: true },
        })
      )._sum.amountRub ?? 0,
    );
  const [last12, prev12, thisMonth] = await Promise.all([
    sum(monthStart(-12), monthStart()),
    sum(monthStart(-24), monthStart(-12)),
    sum(monthStart(), monthStart(1)),
  ]);
  return {
    average12: last12 / 12,
    previous12: prev12 / 12,
    thisMonth,
    months: 12,
  };
}
