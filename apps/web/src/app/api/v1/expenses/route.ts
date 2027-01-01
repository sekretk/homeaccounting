import { prisma } from '@homeaccounting/db';
import { EXPENSE_FILTERS, expenseWhere } from '@/lib/api/filters';
import { API_EXPENSE_FIELDS, toExpenseInput } from '@/lib/api/inputs';
import {
  apiRoute,
  checkQuery,
  readBody,
  readLimit,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { expenseData } from '@/lib/expenses/input';
import { expensePage, expenseRow } from '@/lib/expenses/query';

/** GET /api/v1/expenses?from&to&q&category&…&limit&cursor → { rows, nextCursor }, newest first. */
export const GET = apiRoute('read', async ({ url }) => {
  checkQuery(url, [...EXPENSE_FILTERS, 'cursor', 'limit']);
  return expensePage(
    url.searchParams.get('cursor'),
    readLimit(url, EXPENSES_PAGE_SIZE),
    await expenseWhere(url),
  );
});

/** POST /api/v1/expenses: description, amount, category and counterparty are required. */
export const POST = apiRoute(
  'add',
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
