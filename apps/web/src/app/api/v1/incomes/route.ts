import { prisma } from '@homeaccounting/db';
import { INCOME_FILTERS, incomeWhere } from '@/lib/api/filters';
import { API_INCOME_FIELDS, toIncomeInput } from '@/lib/api/inputs';
import {
  apiRoute,
  checkQuery,
  readBody,
  readLimit,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { incomeData } from '@/lib/incomes/input';
import { incomePage, incomeRow } from '@/lib/incomes/query';

/** GET /api/v1/incomes?from&to&q&source&limit&cursor → { rows, nextCursor }, newest first. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, [...INCOME_FILTERS, 'cursor', 'limit']);
  return incomePage(
    url.searchParams.get('cursor'),
    readLimit(url, EXPENSES_PAGE_SIZE),
    await incomeWhere(url),
  );
});

/** POST /api/v1/incomes: description, source and amount are required; rate too unless RUB. */
export const POST = apiRoute(
  'add',
  async ({ req, userId }) => {
    const input = await toIncomeInput(await readBody(req, API_INCOME_FIELDS));
    const data = valid(
      await incomeData({
        date: todayUtc(),
        description: '',
        sourceId: '',
        currency: 'RUB',
        amount: '',
        rate: '',
        taxRate: '',
        comment: '',
        ...input,
      }),
    );
    const i = await prisma.income.create({
      data: { ...data, createdById: userId } as never,
    });
    return incomeRow(i.id);
  },
  201,
);
