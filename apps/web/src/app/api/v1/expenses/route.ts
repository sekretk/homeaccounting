import { prisma } from '@homeaccounting/db';
import { API_EXPENSE_FIELDS, toExpenseInput } from '@/lib/api/inputs';
import {
  ApiError,
  apiRoute,
  checkQuery,
  readBody,
  readLimit,
  ref,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { FILTER_KEYS, filtersWhere, readFilters } from '@/lib/expenses/filters';
import { expenseData } from '@/lib/expenses/input';
import { expensePage, expenseRow } from '@/lib/expenses/query';

/** GET /api/v1/expenses?from&to&q&category&…&limit&cursor → { rows, nextCursor }, newest first. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, [...FILTER_KEYS, 'cursor', 'limit']);
  const f = readFilters(url.searchParams);
  for (const k of ['from', 'to'] as const) {
    const v = f[k];
    if (v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))))
      throw new ApiError(400, `${k} must be YYYY-MM-DD`);
  }
  for (const k of ['amountMin', 'amountMax', 'coefMin', 'coefMax'] as const)
    if (f[k] && !Number.isFinite(Number(f[k])))
      throw new ApiError(400, `${k} must be a number`);
  for (const k of ['category', 'counterparty', 'bank', 'project'] as const) {
    const v = f[k];
    if (v && !(k === 'project' && v === 'none')) f[k] = await ref(k, v);
  }
  return expensePage(
    url.searchParams.get('cursor'),
    readLimit(url, EXPENSES_PAGE_SIZE),
    await filtersWhere(f),
  );
});

/** POST /api/v1/expenses: description, amount, category and counterparty are required. */
export const POST = apiRoute(
  'write',
  async ({ req, userId }) => {
    const input = await toExpenseInput(await readBody(req, API_EXPENSE_FIELDS));
    const defaultBank =
      input.bankId === undefined
        ? await prisma.bank.findFirst({
            where: { isDefault: true, archived: false },
          })
        : null;
    const data = valid(
      await expenseData({
        date: todayUtc(),
        description: '',
        amount: '',
        coefficient: '1',
        categoryId: '',
        counterpartyId: '',
        bankId: defaultBank ? String(defaultBank.id) : '',
        projectId: 'none',
        recordId: 'none',
        ...input,
      }),
    );
    const e = await prisma.expense.create({
      data: { ...data, createdById: userId } as never,
    });
    return expenseRow(e.id);
  },
  201,
);
