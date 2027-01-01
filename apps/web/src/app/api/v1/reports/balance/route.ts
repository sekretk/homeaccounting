import { dateRange } from '@/lib/api/filters';
import { balanceReport } from '@/lib/api/reports';
import { apiRoute, checkQuery } from '@/lib/api/route';

/** GET /api/v1/reports/balance?from&to → income − expenses, in total and per month. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, ['from', 'to']);
  return balanceReport(dateRange(url));
});
