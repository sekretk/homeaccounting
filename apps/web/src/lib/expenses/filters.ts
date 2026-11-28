import { prisma, type Prisma } from '@homeaccounting/db';

import {
  FILTER_KEYS,
  filtersQuery,
  readFilters,
  type ExpenseFilters,
} from './filters-shared';

export { FILTER_KEYS, filtersQuery, readFilters, type ExpenseFilters };

const num = (v?: string) =>
  v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
const id = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
const day = (v?: string) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : undefined;

export async function filtersWhere(
  f: ExpenseFilters,
): Promise<Prisma.ExpenseWhereInput> {
  const and: Prisma.ExpenseWhereInput[] = [];
  const from = day(f.from),
    to = day(f.to);
  if (from || to)
    and.push({
      date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) },
    });
  if (f.q) and.push({ description: { contains: f.q, mode: 'insensitive' } });
  const aMin = num(f.amountMin),
    aMax = num(f.amountMax);
  if (aMin != null || aMax != null)
    and.push({
      amount: {
        ...(aMin != null ? { gte: aMin } : {}),
        ...(aMax != null ? { lte: aMax } : {}),
      },
    });
  const cMin = num(f.coefMin),
    cMax = num(f.coefMax);
  if (cMin != null || cMax != null)
    and.push({
      coefficient: {
        ...(cMin != null ? { gte: cMin } : {}),
        ...(cMax != null ? { lte: cMax } : {}),
      },
    });
  const cat = id(f.category);
  if (cat != null) {
    const all = await prisma.category.findMany({
      select: { id: true, parentId: true },
    });
    const ids = new Set([cat]);
    for (let grew = true; grew;) {
      grew = false;
      for (const c of all)
        if (c.parentId != null && ids.has(c.parentId) && !ids.has(c.id))
          (ids.add(c.id), (grew = true));
    }
    and.push({ categoryId: { in: [...ids] } });
  }
  const cp = id(f.counterparty);
  if (cp != null) and.push({ counterpartyId: cp });
  const bank = id(f.bank);
  if (bank != null) and.push({ bankId: bank });
  if (f.project === 'none') and.push({ projectId: null });
  else if (id(f.project) != null) and.push({ projectId: id(f.project) });
  return and.length ? { AND: and } : {};
}

export async function filteredSummary(where: Prisma.ExpenseWhereInput) {
  const [agg, adjusted] = await Promise.all([
    prisma.expense.aggregate({ where, _count: true, _sum: { amount: true } }),
    prisma.expense.findMany({
      where,
      select: { amount: true, coefficient: true },
    }),
  ]);
  return {
    count: agg._count,
    sum: Number(agg._sum.amount ?? 0),
    sumAdjusted: adjusted.reduce(
      (s, e) => s + Number(e.amount) * Number(e.coefficient),
      0,
    ),
  };
}
