export const rub = (v: unknown) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(Number(v ?? 0));

export function monthRange(month?: string) {
  const now = new Date();
  const [y, m] = month?.match(/^\d{4}-\d{2}$/)
    ? month.split('-').map(Number)
    : [now.getFullYear(), now.getMonth() + 1];
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1));
  return { from, to, key: `${y}-${String(m).padStart(2, '0')}` };
}

export const today = () => new Date().toISOString().slice(0, 10);
