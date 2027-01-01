'use server';

import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { incomeData, type IncomeInput } from '@/lib/incomes/input';
import { incomeInput, incomeRow, type IncomeRow } from '@/lib/incomes/query';

type Result = { ok: true; row: IncomeRow } | { ok: false; error: string };

export async function createIncome(input: IncomeInput): Promise<Result> {
  const user = await requireUser();
  const r = await incomeData(input);
  if ('error' in r) return { ok: false, error: r.error };
  const i = await prisma.income.create({
    data: { ...(r.data as object), createdById: user.id } as never,
  });
  return { ok: true, row: await incomeRow(i.id) };
}

/** Inline edit: one field changes; the whole row is re-validated (ruble value/tax recomputed). */
export async function updateIncomeField(
  id: string,
  field: keyof IncomeInput,
  value: string,
): Promise<Result> {
  await requireUser();
  const cur = await incomeRow(id);
  const r = await incomeData(
    { ...incomeInput(cur), [field]: value },
    cur.source?.id,
  );
  if ('error' in r) return { ok: false, error: r.error };
  await prisma.income.update({ where: { id }, data: r.data });
  return { ok: true, row: await incomeRow(id) };
}

export async function deleteIncome(id: string): Promise<{ ok: true }> {
  await requireUser();
  await prisma.income.delete({ where: { id } });
  return { ok: true };
}
