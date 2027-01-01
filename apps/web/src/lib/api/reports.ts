import { prisma, type Prisma } from '@homeaccounting/db';

/** Totals for the API, computed here so that callers (often a language model) don't add up rows. */
const cents = (n: number) => Math.round(n * 100) / 100;

export const EXPENSE_GROUPS = [
  'month',
  'year',
  'category',
  'topCategory',
  'counterparty',
  'bank',
  'project',
] as const;
export const INCOME_GROUPS = ['month', 'year', 'source', 'currency'] as const;

type Ref = { id: number; name: string } | null;
type Value = string | Ref;
const ref = (x: { id: number; name: string } | null): Ref =>
  x && { id: x.id, name: x.name };

/** Group rows by the given dimensions and sum the measures: oldest period first, then largest first. */
function group<R, D extends string, M extends string>(
  rows: R[],
  dims: D[],
  value: (row: R, dim: D) => Value,
  measures: Record<M, (row: R) => number>,
  sortBy: NoInfer<M>,
) {
  const names = Object.keys(measures) as M[];
  const zero = () =>
    Object.fromEntries(names.map((m) => [m, 0])) as Record<M, number>;
  const round = (s: Record<M, number>) =>
    Object.fromEntries(names.map((m) => [m, cents(s[m])])) as Record<M, number>;
  const total = { count: 0, sums: zero() };
  const groups = new Map<
    string,
    { values: Value[]; count: number; sums: Record<M, number> }
  >();
  for (const r of rows) {
    const values = dims.map((d) => value(r, d));
    const id = JSON.stringify(values);
    let g = groups.get(id);
    if (!g) groups.set(id, (g = { values, count: 0, sums: zero() }));
    for (const t of [total, g]) {
      t.count++;
      for (const m of names) t.sums[m] += measures[m](r);
    }
  }
  const time = dims.findIndex((d) => d === 'month' || d === 'year');
  const list = [...groups.values()].sort(
    (a, b) =>
      (time >= 0
        ? String(a.values[time]).localeCompare(String(b.values[time]))
        : 0) || b.sums[sortBy] - a.sums[sortBy],
  );
  return {
    count: total.count,
    ...round(total.sums),
    ...(dims.length
      ? {
          groups: list.map((g) => ({
            ...Object.fromEntries(dims.map((d, i) => [d, g.values[i]])),
            count: g.count,
            ...round(g.sums),
          })),
        }
      : {}),
  };
}

export async function expenseReport(
  where: Prisma.ExpenseWhereInput,
  dims: (typeof EXPENSE_GROUPS)[number][],
) {
  const rows = await prisma.expense.findMany({
    where,
    select: {
      date: true,
      amount: true,
      coefficient: true,
      category: { select: { id: true, name: true, parent: true } },
      counterparty: { select: { id: true, name: true } },
      bank: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
    },
  });
  return group(
    rows,
    dims,
    (r, d) => {
      const date = r.date.toISOString();
      switch (d) {
        case 'month':
          return date.slice(0, 7);
        case 'year':
          return date.slice(0, 4);
        case 'topCategory':
          return ref(r.category?.parent ?? r.category);
        default:
          return ref(r[d]);
      }
    },
    {
      sum: (r) => Number(r.amount),
      sumAdjusted: (r) => Number(r.amount) * Number(r.coefficient),
    },
    'sumAdjusted',
  );
}

export async function incomeReport(
  where: Prisma.IncomeWhereInput,
  dims: (typeof INCOME_GROUPS)[number][],
) {
  const rows = await prisma.income.findMany({
    where,
    select: {
      date: true,
      currency: true,
      amountRub: true,
      taxDue: true,
      source: { select: { id: true, name: true } },
    },
  });
  return group(
    rows,
    dims,
    (r, d) => {
      const date = r.date.toISOString();
      if (d === 'month') return date.slice(0, 7);
      if (d === 'year') return date.slice(0, 4);
      return d === 'currency' ? r.currency : ref(r.source);
    },
    {
      sumRub: (r) => Number(r.amountRub ?? 0),
      taxDue: (r) => Number(r.taxDue ?? 0),
    },
    'sumRub',
  );
}

/** Income minus expenses (household share) per month. */
export async function balanceReport(range: {
  date?: { gte?: Date; lte?: Date };
}) {
  const [inc, exp] = await Promise.all([
    incomeReport(range, ['month']),
    expenseReport(range, ['month']),
  ]);
  const months = new Map<string, { income: number; expenses: number }>();
  const at = (m: string) => {
    if (!months.has(m)) months.set(m, { income: 0, expenses: 0 });
    return months.get(m)!;
  };
  type G = { month: string; sumRub: number; sumAdjusted: number };
  for (const g of (inc.groups ?? []) as unknown as G[])
    at(g.month).income = g.sumRub;
  for (const g of (exp.groups ?? []) as unknown as G[])
    at(g.month).expenses = g.sumAdjusted;
  return {
    income: inc.sumRub,
    expenses: exp.sumAdjusted,
    balance: cents(inc.sumRub - exp.sumAdjusted),
    months: [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, v]) => ({
        month,
        ...v,
        balance: cents(v.income - v.expenses),
      })),
  };
}
