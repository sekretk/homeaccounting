/** ИИС vs prepaying the mortgage (ADR 0009). Pure functions, no database. */

export type MonthInput = {
  month: string;
  input: number;
  dividends: number;
  note: string | null;
};
export type Params = { mortgageRate: number; taxRefunds: number };
export type LedgerRow = MonthInput & {
  /** cumulative paid in, including this month */
  paid: number;
  /** interest that prepaying `paid` would have saved this month */
  interestMonth: number;
  interest: number;
  dividendsTotal: number;
};

const TZ = 'Europe/Moscow';
/** Calendar month in Moscow, YYYY-MM (the server runs in UTC). */
export const moscowMonth = (d: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
  }).format(d);
/** "2026-11-28 21:00", Moscow time. */
export const moscowTime = (d: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: TZ,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(d);

const nextMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

/**
 * Month by month, oldest first, through `until`. Interest accrues on the cumulative paid-in sum every
 * month, also in months without a row: the mortgage is still being paid.
 */
export function ledger(
  months: MonthInput[],
  rate: number,
  until: string,
): LedgerRow[] {
  if (!months.length) return [];
  const rows = new Map(months.map((m) => [m.month, m]));
  const keys = [...rows.keys()].sort();
  const last = keys[keys.length - 1] > until ? keys[keys.length - 1] : until;
  const out: LedgerRow[] = [];
  let paid = 0,
    interest = 0,
    dividendsTotal = 0;
  for (let month = keys[0]; month <= last; month = nextMonth(month)) {
    const r = rows.get(month);
    paid += r?.input ?? 0;
    dividendsTotal += r?.dividends ?? 0;
    const interestMonth = (paid * rate) / 100 / 12;
    interest += interestMonth;
    out.push({
      month,
      input: r?.input ?? 0,
      dividends: r?.dividends ?? 0,
      note: r?.note ?? null,
      paid,
      interestMonth,
      interest,
      dividendsTotal,
    });
  }
  return out;
}

/** surplus = portfolio − paid in + tax refunds − mortgage interest saved + dividends */
export function compare(
  portfolio: number,
  months: MonthInput[],
  params: Params,
  until: string,
) {
  const last = ledger(months, params.mortgageRate, until).at(-1);
  const paid = last?.paid ?? 0;
  const interest = last?.interest ?? 0;
  const dividends = last?.dividendsTotal ?? 0;
  return {
    paid,
    interest,
    dividends,
    surplus: portfolio - paid + params.taxRefunds - interest + dividends,
  };
}

/** Ledger rows with the last snapshot of each month and its change against the previous month that has one. */
export function withMonthEnd<S extends { month: string; surplus: number }>(
  rows: LedgerRow[],
  /** oldest first */
  snapshots: S[],
) {
  const monthEnd = new Map(snapshots.map((s) => [s.month, s]));
  let prev: number | null = null;
  return rows.map((r) => {
    const end = monthEnd.get(r.month);
    const change = end && prev != null ? end.surplus - prev : null;
    if (end) prev = end.surplus;
    return { ...r, end, change };
  });
}
