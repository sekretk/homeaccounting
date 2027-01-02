import { moscowMonth } from './calc';

/** Checks shared by the page's forms and /api/v1. Values are text, as typed or from JSON. */
type Result<T> = { data: T } | { error: string };

/** "12 500,50" → 12500.5; empty → 0; null if it is not an amount with up to two decimals. */
function amount(text: string) {
  const v = text.replace(/\s/g, '').replace(',', '.').replace('−', '-');
  if (!v) return 0;
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(v)) return null;
  return Number(v);
}

export type MonthEntry = {
  month: string;
  input: number;
  dividends: number;
  note: string | null;
};

export function monthEntry(v: {
  month: string;
  input: string;
  dividends: string;
  note: string;
}): Result<MonthEntry> {
  const { month } = v;
  const input = amount(v.input);
  const dividends = amount(v.dividends);
  const note = v.note.trim() || null;
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month < '2015-01')
    return { error: 'Choose a month (YYYY-MM)' };
  if (month > moscowMonth(new Date()))
    return { error: 'The month is in the future' };
  if (input == null || dividends == null)
    return { error: 'Enter amounts like 12500 or 12500.50' };
  if (!input && !dividends) return { error: 'Enter an amount' };
  if (note && note.length > 500) return { error: 'The note is too long' };
  return { data: { month, input, dividends, note } };
}

export function settingsData(v: {
  mortgageRate: string;
  taxRefunds: string;
}): Result<{ mortgageRate: string; taxRefunds: number }> {
  const mortgageRate = v.mortgageRate.trim().replace(',', '.');
  const taxRefunds = amount(v.taxRefunds);
  if (!/^\d{1,2}(\.\d{1,3})?$/.test(mortgageRate))
    return { error: 'Enter the rate in percent, like 7.5' };
  if (taxRefunds == null || taxRefunds < 0)
    return { error: 'Enter tax refunds like 52000' };
  return { data: { mortgageRate, taxRefunds } };
}
