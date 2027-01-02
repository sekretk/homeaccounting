import { prisma } from '@homeaccounting/db';
import {
  compare,
  ledger,
  moscowMonth,
  withMonthEnd,
  type MonthInput,
} from './calc';
import type { MonthEntry } from './input';
import { fetchPortfolio, TInvestError, type PortfolioDetails } from './tinvest';

export async function loadMonths(): Promise<MonthInput[]> {
  const rows = await prisma.investmentMonth.findMany({
    orderBy: { month: 'asc' },
  });
  return rows.map((r) => ({
    month: r.month,
    input: Number(r.input),
    dividends: Number(r.dividends),
    note: r.note,
  }));
}

export const loadSettings = () =>
  prisma.investmentSettings.findUnique({ where: { id: 1 } });

/** Adds the amounts to the month (a minus corrects a mistake); the note is appended. */
export async function addMonthEntry({
  month,
  input,
  dividends,
  note,
}: MonthEntry) {
  // one statement, so two people adding at once don't lose an amount
  await prisma.$executeRaw`
    INSERT INTO investment_months AS m (month, input, dividends, note)
    VALUES (${month}, ${input}::numeric, ${dividends}::numeric, ${note}::text)
    ON CONFLICT (month) DO UPDATE SET
      input = m.input + excluded.input,
      dividends = m.dividends + excluded.dividends,
      note = NULLIF(concat_ws('; ', NULLIF(m.note, ''), excluded.note), '')`;
}

export const saveInvestmentSettings = (data: {
  mortgageRate: string;
  taxRefunds: number;
}) =>
  prisma.investmentSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...data },
    update: data,
  });

const round = (n: number) => Math.round(n * 100) / 100;

/** The figures of the Investments page, for /api/v1. */
export async function investmentReport() {
  const [settings, months, snapshots, latest] = await Promise.all([
    loadSettings(),
    loadMonths(),
    prisma.investmentSnapshot.findMany({
      orderBy: { takenAt: 'asc' },
      select: { takenAt: true, portfolio: true, surplus: true },
    }),
    prisma.investmentSnapshot.findFirst({ orderBy: { takenAt: 'desc' } }),
  ]);
  const now = moscowMonth(new Date());
  const params = {
    mortgageRate: Number(settings?.mortgageRate ?? 0),
    taxRefunds: Number(settings?.taxRefunds ?? 0),
  };
  const portfolio = Number(latest?.portfolio ?? 0);
  const current = compare(portfolio, months, params, now);
  const details = latest?.details as PortfolioDetails | null | undefined;
  return {
    updatedAt: latest?.takenAt ?? null,
    lastAttemptAt: settings?.lastAttemptAt ?? null,
    lastError: settings?.lastError ?? null,
    settings: settings && params,
    // without a portfolio or a rate there is nothing to compare, as on the page
    current:
      latest && settings
        ? {
            portfolio,
            paidIn: round(current.paid),
            taxRefunds: params.taxRefunds,
            interestSaved: round(current.interest),
            dividends: round(current.dividends),
            surplus: round(current.surplus),
          }
        : null,
    totals:
      details?.totals.map((t) => ({ ...t, value: round(t.value) })) ?? null,
    positions:
      details?.positions.map((p) => ({
        ...p,
        value: round(p.value),
        yield: round(p.yield),
      })) ?? null,
    months: withMonthEnd(
      ledger(months, params.mortgageRate, now),
      snapshots.map((s) => ({
        month: moscowMonth(s.takenAt),
        portfolio: Number(s.portfolio),
        surplus: Number(s.surplus),
      })),
    )
      .map((r) => ({
        month: r.month,
        paidIn: r.input,
        dividends: r.dividends,
        interestSaved: round(r.interestMonth),
        portfolio: r.end?.portfolio ?? null,
        surplus: r.end?.surplus ?? null,
        surplusChange: r.change == null ? null : round(r.change),
        note: r.note,
      }))
      .reverse(),
  };
}

/**
 * Fetch the portfolio and record a snapshot. On failure nothing is recorded except the error, which
 * the page shows. Used by the daily job and the "Update now" button.
 */
export async function updateInvestments(): Promise<{ error?: string }> {
  const [settings, months] = await Promise.all([loadSettings(), loadMonths()]);
  if (!settings || !months.length)
    return { error: 'Add the mortgage rate and the first month first' };
  const at = new Date();
  try {
    const { total, details } = await fetchPortfolio();
    const { surplus } = compare(
      total,
      months,
      {
        mortgageRate: Number(settings.mortgageRate),
        taxRefunds: Number(settings.taxRefunds),
      },
      moscowMonth(at),
    );
    await prisma.$transaction([
      prisma.investmentSnapshot.create({
        data: {
          takenAt: at,
          portfolio: total.toFixed(2),
          surplus: surplus.toFixed(2),
          details,
        },
      }),
      prisma.investmentSettings.update({
        where: { id: 1 },
        data: { lastAttemptAt: at, lastError: null },
      }),
    ]);
    return {};
  } catch (e) {
    const error =
      e instanceof TInvestError ? e.message : 'The update failed on the server';
    if (!(e instanceof TInvestError)) console.error('investments update', e);
    await prisma.investmentSettings.update({
      where: { id: 1 },
      data: { lastAttemptAt: at, lastError: error },
    });
    return { error };
  }
}
