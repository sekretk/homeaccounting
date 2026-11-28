const rubFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const rubFmt2 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "12,345 ₽" — whole roubles for summaries. */
export const rub = (v: unknown) => `${rubFmt.format(Number(v ?? 0))} ₽`;
/** "12,345.5 ₽" — exact amounts in lists. */
export const rubExact = (v: unknown) => `${rubFmt2.format(Number(v ?? 0))} ₽`;

export function monthRange(month?: string) {
  const now = new Date();
  const [y, m] = month?.match(/^\d{4}-\d{2}$/)
    ? month.split('-').map(Number)
    : [now.getFullYear(), now.getMonth() + 1];
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1));
  const shift = (d: number) => {
    const t = new Date(Date.UTC(y, m - 1 + d, 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  return {
    from,
    to,
    key: `${y}-${String(m).padStart(2, '0')}`,
    prev: shift(-1),
    next: shift(1),
    label: from.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  };
}

export const today = () => new Date().toISOString().slice(0, 10);
export const day = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : '—';
