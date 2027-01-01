import { prisma } from '@homeaccounting/db';
import { CURRENCIES, type Currency } from './types';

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

const num = (v: string) => {
  const t = (v ?? '').trim().replace(',', '.').replace(/\s/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Validate the whole income and map it onto the DB columns (per-currency amount/rate + ruble value).
 * `currentSourceId`: when editing, the source it already has stays valid even if archived since.
 */
export async function incomeData(
  input: IncomeInput,
  currentSourceId?: number,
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
    (sourceId !== currentSourceId &&
      !(await prisma.incomeSource.count({
        where: { id: sourceId, archived: false },
      })))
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
