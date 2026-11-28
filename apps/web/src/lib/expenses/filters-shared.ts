/**
 * Expense filters for Reports → Expenses (and /api/expenses). One filter per field; all set filters
 * are combined with AND. Category includes its sub-categories; project "none" = without project.
 */
export const FILTER_KEYS = [
  'from',
  'to',
  'q',
  'amountMin',
  'amountMax',
  'category',
  'counterparty',
  'bank',
  'project',
  'coefMin',
  'coefMax',
] as const;
export type ExpenseFilters = Partial<
  Record<(typeof FILTER_KEYS)[number], string>
>;

export function readFilters(
  sp: URLSearchParams | Record<string, string | string[] | undefined>,
): ExpenseFilters {
  const get = (k: string) =>
    (sp instanceof URLSearchParams
      ? sp.get(k)
      : (sp[k] as string | undefined)) ?? '';
  const f: ExpenseFilters = {};
  for (const k of FILTER_KEYS) {
    const v = String(get(k)).trim();
    if (v) f[k] = v;
  }
  return f;
}

export const filtersQuery = (f: ExpenseFilters) =>
  new URLSearchParams(f as Record<string, string>).toString();
