'use server';

import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import {
  CURRENCIES,
  incomeRow,
  type Currency,
  type IncomeRow,
} from '@/lib/incomes/query';

export type IncomeInput = {
  date: string;
  description: string;
  sourceId: string;
  currency: string;
  amount: string;
  /** rubles per 1 unit of currency; required unless RUB */
  rate: string;
  /** percent; optional */
  taxRate: string;
  comment: string;
};
type Result = { ok: true; row: IncomeRow } | { ok: false; error: string };

const num = (v: string) => {
  const t = (v ?? '').trim().replace(',', '.').replace(/\s/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

/** Validate the whole income and map it onto the DB columns (per-currency amount/rate + ruble value). */
async function toData(
  input: IncomeInput,
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const date = input.date?.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? ''))
    return { error: 'Date is required' };
  if (!input.description?.trim()) return { error: 'Description is required' };
  const sourceId = /^\d+$/.test(input.sourceId ?? '')
    ? Number(input.sourceId)
    : null;
  if (
    sourceId == null ||
    !(await prisma.incomeSource.count({
      where: { id: sourceId, archived: false },
    }))
  )
    return { error: 'Choose a source from the list' };
  const currency = input.currency as Currency;
  if (!CURRENCIES.includes(currency)) return { error: 'Choose a currency' };
  const amount = num(input.amount);
  if (amount == null || Number.isNaN(amount) || amount <= 0)
    return { error: 'Amount must be a positive number' };
  const rate = num(input.rate);
  const taxRate = num(input.taxRate);
  if (currency !== 'RUB' && (rate == null || Number.isNaN(rate) || rate <= 0))
    return { error: `Rate (₽ per 1 ${currency}) is required` };
  if (
    taxRate != null &&
    (Number.isNaN(taxRate) || taxRate < 0 || taxRate > 100)
  )
    return { error: 'Tax must be between 0 and 100 %' };

  const rub =
    currency === 'RUB' ? amount : Math.round(amount * rate! * 100) / 100;
  return {
    data: {
      date: new Date(`${date}T00:00:00Z`),
      description: input.description.trim(),
      sourceId,
      currency,
      amountRub: rub,
      amountUsd: currency === 'USD' ? amount : null,
      rateUsdRub: currency === 'USD' ? rate : null,
      amountUzs: currency === 'UZS' ? amount : null,
      rateUzsRub: currency === 'UZS' ? rate : null,
      taxRate,
      taxDue: taxRate != null ? Math.round(rub * taxRate) / 100 : null,
      comment: input.comment?.trim() || null,
    },
  };
}

export async function createIncome(input: IncomeInput): Promise<Result> {
  const user = await requireUser();
  const r = await toData(input);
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
  const input: IncomeInput = {
    date: cur.date,
    description: cur.description,
    sourceId: cur.source ? String(cur.source.id) : '',
    currency: cur.currency,
    amount: cur.amount == null ? '' : String(cur.amount),
    rate: cur.rate == null ? '' : String(cur.rate),
    taxRate: cur.taxRate == null ? '' : String(cur.taxRate),
    comment: cur.comment ?? '',
    [field]: value,
  };
  const r = await toData(input);
  if ('error' in r) return { ok: false, error: r.error };
  await prisma.income.update({ where: { id }, data: r.data });
  return { ok: true, row: await incomeRow(id) };
}

export async function deleteIncome(id: string): Promise<{ ok: true }> {
  await requireUser();
  await prisma.income.delete({ where: { id } });
  return { ok: true };
}
