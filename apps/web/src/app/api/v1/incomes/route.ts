import { prisma } from '@homeaccounting/db';
import {
  apiRoute,
  checkQuery,
  readBody,
  readLimit,
  ref,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { incomeData } from '@/lib/incomes/input';
import { incomePage, incomeRow } from '@/lib/incomes/query';

const FIELDS = [
  'date',
  'description',
  'source',
  'currency',
  'amount',
  'rate',
  'taxRate',
  'comment',
] as const;

/** GET /api/v1/incomes?limit&cursor → { rows, nextCursor }, newest first. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, ['cursor', 'limit']);
  return incomePage(
    url.searchParams.get('cursor'),
    readLimit(url, EXPENSES_PAGE_SIZE),
  );
});

/** POST /api/v1/incomes: description, source and amount are required; rate too unless RUB. */
export const POST = apiRoute(
  'write',
  async ({ req, userId }) => {
    const b = await readBody(req, FIELDS);
    const data = valid(
      await incomeData({
        date: b.date ?? todayUtc(),
        description: b.description ?? '',
        sourceId: await ref('source', b.source ?? ''),
        currency: b.currency ?? 'RUB',
        amount: b.amount ?? '',
        rate: b.rate ?? '',
        taxRate: b.taxRate ?? '',
        comment: b.comment ?? '',
      }),
    );
    const i = await prisma.income.create({
      data: { ...data, createdById: userId } as never,
    });
    return incomeRow(i.id);
  },
  201,
);
