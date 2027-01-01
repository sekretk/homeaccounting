'use server';

import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import {
  EXPENSE_FIELDS,
  expenseData,
  expenseField,
  type ExpenseField,
  type ExpenseInput,
} from '@/lib/expenses/input';
import { expenseRow, type ExpenseRow } from '@/lib/expenses/query';

type Result = { ok: true; row: ExpenseRow } | { ok: false; error: string };

export async function createExpense(input: ExpenseInput): Promise<Result> {
  const user = await requireUser();
  const r = await expenseData(input);
  if ('error' in r) return { ok: false, error: r.error };
  const e = await prisma.expense.create({
    data: { ...r.data, createdById: user.id } as never,
  });
  return { ok: true, row: await expenseRow(e.id) };
}

/** Inline edit: save one field (called on blur / on pick). */
export async function updateExpenseField(
  id: string,
  name: ExpenseField,
  value: string,
): Promise<Result> {
  await requireUser();
  if (!EXPENSE_FIELDS.includes(name))
    return { ok: false, error: 'Unknown field' };
  const r = await expenseField(name, value);
  if ('error' in r) return { ok: false, error: r.error };
  await prisma.expense.update({ where: { id }, data: r.data });
  return { ok: true, row: await expenseRow(id) };
}

export async function deleteExpense(id: string): Promise<{ ok: true }> {
  await requireUser();
  await prisma.expense.delete({ where: { id } });
  return { ok: true };
}
