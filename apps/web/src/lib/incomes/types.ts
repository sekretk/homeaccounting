/** Client-safe income types and constants (no server imports). */
export const CURRENCIES = ['RUB', 'USD', 'UZS'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const CURRENCY_SIGN: Record<Currency, string> = {
  RUB: '₽',
  USD: '$',
  UZS: 'UZS',
};

/** Serializable income row. `amount` is in `currency`; `amountRub` is the ruble value. */
export type IncomeRow = {
  id: string;
  date: string;
  description: string;
  currency: Currency;
  amount: number | null;
  rate: number | null;
  taxRate: number | null;
  amountRub: number | null;
  comment: string | null;
  source: { id: number; name: string; color: string } | null;
};
