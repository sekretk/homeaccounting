'use server';

import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { expenseRow, type ExpenseRow } from '@/lib/expenses/query';

/** Fields of an expense as the form/inline editor sends them. projectId: "none" = explicitly no project. */
export type ExpenseInput = {
  date: string;
  description: string;
  amount: string;
  coefficient: string;
  categoryId: string;
  counterpartyId: string;
  bankId: string;
  projectId: string;
};
type Field = keyof ExpenseInput;
type Result = { ok: true; row: ExpenseRow } | { ok: false; error: string };

const toId = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);

/** Validate one field → Prisma data. All fields are mandatory; names must be existing entries. */
async function field(
  name: Field,
  raw: string,
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const v = (raw ?? '').trim();
  switch (name) {
    case 'date': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))
        return { error: 'Date is required' };
      return { data: { date: new Date(`${v}T00:00:00Z`) } };
    }
    case 'description':
      return v
        ? { data: { description: v } }
        : { error: 'Description is required' };
    case 'amount': {
      const n = Number(v.replace(',', '.').replace(/\s/g, ''));
      return v && Number.isFinite(n) && n > 0
        ? { data: { amount: n } }
        : { error: 'Amount must be a positive number' };
    }
    case 'coefficient': {
      const n = Number(v);
      return v && n >= 0 && n <= 1
        ? { data: { coefficient: n } }
        : { error: 'Coefficient must be between 0 and 1' };
    }
    case 'categoryId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.category.count({ where: { id, archived: false } }));
      return ok
        ? { data: { categoryId: id } }
        : { error: 'Choose a category from the list' };
    }
    case 'counterpartyId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.counterparty.count({ where: { id, archived: false } }));
      return ok
        ? { data: { counterpartyId: id } }
        : { error: 'Choose a counterparty from the list' };
    }
    case 'bankId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.bank.count({ where: { id, archived: false } }));
      return ok
        ? { data: { bankId: id } }
        : { error: 'Choose a bank from the list' };
    }
    case 'projectId': {
      if (v === 'none') return { data: { projectId: null } };
      const id = toId(v);
      const ok = id != null && (await prisma.project.count({ where: { id } }));
      return ok
        ? { data: { projectId: id } }
        : { error: 'Choose a project or “No project”' };
    }
  }
}

const FIELDS: Field[] = [
  'date',
  'description',
  'amount',
  'coefficient',
  'categoryId',
  'counterpartyId',
  'bankId',
  'projectId',
];

export async function createExpense(input: ExpenseInput): Promise<Result> {
  const user = await requireUser();
  const data: Record<string, unknown> = { createdById: user.id };
  for (const f of FIELDS) {
    const r = await field(f, input[f]);
    if ('error' in r) return { ok: false, error: r.error };
    Object.assign(data, r.data);
  }
  const e = await prisma.expense.create({
    data: data as Parameters<typeof prisma.expense.create>[0]['data'],
  });
  return { ok: true, row: await expenseRow(e.id) };
}

/** Inline edit: save one field (called on blur / on pick). */
export async function updateExpenseField(
  id: string,
  name: Field,
  value: string,
): Promise<Result> {
  await requireUser();
  if (!FIELDS.includes(name)) return { ok: false, error: 'Unknown field' };
  const r = await field(name, value);
  if ('error' in r) return { ok: false, error: r.error };
  await prisma.expense.update({ where: { id }, data: r.data });
  return { ok: true, row: await expenseRow(id) };
}

export async function deleteExpense(id: string): Promise<{ ok: true }> {
  await requireUser();
  await prisma.expense.delete({ where: { id } });
  return { ok: true };
}
