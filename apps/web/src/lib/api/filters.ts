import type { Prisma } from '@homeaccounting/db';
import { FILTER_KEYS, filtersWhere, readFilters } from '@/lib/expenses/filters';
import { ApiError, ref } from './route';

function dateParam(url: URL, k: 'from' | 'to') {
  const v = url.searchParams.get(k)?.trim();
  if (!v) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))
    throw new ApiError(400, `${k} must be YYYY-MM-DD`);
  return new Date(`${v}T00:00:00Z`);
}

export function dateRange(url: URL) {
  const gte = dateParam(url, 'from');
  const lte = dateParam(url, 'to');
  return gte || lte ? { date: { gte, lte } } : {};
}

export const EXPENSE_FILTERS = FILTER_KEYS;

/** Expense filters as in Reports → Expenses; names work besides ids, bad values are errors. */
export async function expenseWhere(
  url: URL,
): Promise<Prisma.ExpenseWhereInput> {
  dateRange(url);
  const f = readFilters(url.searchParams);
  for (const k of ['amountMin', 'amountMax', 'coefMin', 'coefMax'] as const)
    if (f[k] && !Number.isFinite(Number(f[k])))
      throw new ApiError(400, `${k} must be a number`);
  for (const k of ['category', 'counterparty', 'bank', 'project'] as const) {
    const v = f[k];
    if (v && !(k === 'project' && v === 'none')) f[k] = await ref(k, v);
  }
  return filtersWhere(f);
}

export const INCOME_FILTERS = ['from', 'to', 'q', 'source'] as const;

export async function incomeWhere(url: URL): Promise<Prisma.IncomeWhereInput> {
  const q = url.searchParams.get('q')?.trim();
  const source = url.searchParams.get('source')?.trim();
  return {
    ...dateRange(url),
    ...(q ? { description: { contains: q, mode: 'insensitive' } } : {}),
    ...(source ? { sourceId: Number(await ref('source', source)) } : {}),
  };
}

/** `groupBy=month,category`: up to two of the allowed dimensions. */
export function readGroupBy<T extends string>(
  url: URL,
  allowed: readonly T[],
): T[] {
  const list = (url.searchParams.get('groupBy') ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const bad = list.find((x) => !(allowed as readonly string[]).includes(x));
  if (bad !== undefined || list.length > 2 || new Set(list).size < list.length)
    throw new ApiError(
      400,
      `groupBy takes one or two different values of: ${allowed.join(', ')}`,
    );
  return list as T[];
}
