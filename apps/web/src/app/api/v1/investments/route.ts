import { apiRoute, checkQuery } from '@/lib/api/route';
import { investmentReport } from '@/lib/investments/store';

/** GET /api/v1/investments → current comparison, positions, settings and months, newest first. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, []);
  return investmentReport();
});
