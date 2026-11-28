import { prisma } from '@homeaccounting/db';
import { PROJECT_PALETTE } from '@/lib/colors';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';

import { CURRENCIES, type Currency, type IncomeRow } from './types';

export {
  CURRENCIES,
  CURRENCY_SIGN,
  type Currency,
  type IncomeRow,
} from './types';

const include = { source: true } as const;
type WithSource = Awaited<
  ReturnType<typeof prisma.income.findFirstOrThrow<{ include: typeof include }>>
>;
const n = (v: unknown) => (v == null ? null : Number(v));

export const sourceColor = (s: { id: number; color: string | null }) =>
  s.color ?? PROJECT_PALETTE[s.id % PROJECT_PALETTE.length];

export function toIncomeRow(i: WithSource): IncomeRow {
  const currency = (CURRENCIES as readonly string[]).includes(i.currency)
    ? (i.currency as Currency)
    : 'RUB';
  const amount =
    currency === 'USD'
      ? n(i.amountUsd)
      : currency === 'UZS'
        ? n(i.amountUzs)
        : n(i.amountRub);
  const rate =
    currency === 'USD'
      ? n(i.rateUsdRub)
      : currency === 'UZS'
        ? n(i.rateUzsRub)
        : null;
  return {
    id: i.id,
    date: i.date.toISOString().slice(0, 10),
    description: i.description,
    currency,
    amount,
    rate,
    taxRate: n(i.taxRate),
    amountRub: n(i.amountRub),
    comment: i.comment,
    source: i.source
      ? { id: i.source.id, name: i.source.name, color: sourceColor(i.source) }
      : null,
  };
}

/** Newest first; same chunk size as expenses (EXPENSES_PAGE_SIZE). */
export async function incomePage(
  cursor?: string | null,
  limit = EXPENSES_PAGE_SIZE,
) {
  const rows = await prisma.income.findMany({
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    include,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  return {
    rows: rows.slice(0, limit).map(toIncomeRow),
    nextCursor: rows.length > limit ? rows[limit - 1].id : null,
  };
}

export async function incomeRow(id: string) {
  return toIncomeRow(
    await prisma.income.findUniqueOrThrow({ where: { id }, include }),
  );
}
