import { prisma } from '@homeaccounting/db';
import { compare, moscowMonth, type MonthInput } from './calc';
import { fetchPortfolio, TInvestError } from './tinvest';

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
