import { INCOME_FILTERS, incomeWhere, readGroupBy } from '@/lib/api/filters';
import { INCOME_GROUPS, incomeReport } from '@/lib/api/reports';
import { apiRoute, checkQuery } from '@/lib/api/route';

/** GET /api/v1/reports/incomes?<filters>&groupBy=month,source → ruble totals. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, [...INCOME_FILTERS, 'groupBy']);
  return incomeReport(await incomeWhere(url), readGroupBy(url, INCOME_GROUPS));
});
