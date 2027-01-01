import { prisma } from '@homeaccounting/db';
import { apiRoute } from '@/lib/api/route';

/** GET /api/v1/dictionaries → every entry that new expenses and incomes can use. */
export const GET = apiRoute('read', async () => {
  const where = { archived: false };
  const select = { id: true, name: true } as const;
  const orderBy = { name: 'asc' } as const;
  const [categories, counterparties, banks, projects, sources] =
    await Promise.all([
      prisma.category.findMany({
        where,
        select: { ...select, parentId: true },
        orderBy,
      }),
      prisma.counterparty.findMany({ where, select, orderBy }),
      prisma.bank.findMany({
        where,
        select: { ...select, isDefault: true },
        orderBy,
      }),
      prisma.project.findMany({
        where: { finishedAt: null },
        select: { ...select, parentId: true },
        orderBy,
      }),
      prisma.incomeSource.findMany({ where, select, orderBy }),
    ]);
  return { categories, counterparties, banks, projects, sources };
});
