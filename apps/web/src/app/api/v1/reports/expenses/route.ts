import { EXPENSE_FILTERS, expenseWhere, readGroupBy } from '@/lib/api/filters';
import { EXPENSE_GROUPS, expenseReport } from '@/lib/api/reports';
import { apiRoute, checkQuery } from '@/lib/api/route';

/** GET /api/v1/reports/expenses?<filters>&groupBy=month,topCategory → totals over ALL matching rows. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, [...EXPENSE_FILTERS, 'groupBy']);
  return expenseReport(
    await expenseWhere(url),
    readGroupBy(url, EXPENSE_GROUPS),
  );
});
