import { prisma } from '@homeaccounting/db';
import { API_EXPENSE_FIELDS, toExpenseInput } from '@/lib/api/inputs';
import { apiRoute, readBody, valid } from '@/lib/api/route';
import { expenseField, type ExpenseField } from '@/lib/expenses/input';
import { expenseRow } from '@/lib/expenses/query';

type P = { id: string };

export const GET = apiRoute<P>('read', ({ params }) => expenseRow(params.id));

/** Change only the given fields, e.g. { "record": 12 } links the expense to a garage record. */
export const PATCH = apiRoute<P>('write', async ({ req, params }) => {
  const input = await toExpenseInput(await readBody(req, API_EXPENSE_FIELDS));
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input))
    Object.assign(data, valid(await expenseField(k as ExpenseField, v)));
  await prisma.expense.update({ where: { id: params.id }, data });
  return expenseRow(params.id);
});

export const DELETE = apiRoute<P>('write', async ({ params }) => {
  await prisma.expense.delete({ where: { id: params.id } });
  return { ok: true };
});
