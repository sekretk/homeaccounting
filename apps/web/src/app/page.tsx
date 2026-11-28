import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { monthRange, rub } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireUser();
  const { from, to, key } = monthRange((await searchParams).month);
  const where = { date: { gte: from, lt: to } };
  const [expenses, incomes, categories] = await Promise.all([
    prisma.expense.findMany({
      where,
      select: { amount: true, coefficient: true, categoryId: true },
    }),
    prisma.income.aggregate({ where, _sum: { amountRub: true } }),
    prisma.category.findMany(),
  ]);
  const byCat = new Map<number | null, number>();
  let total = 0;
  for (const e of expenses) {
    const v = Number(e.amount) * Number(e.coefficient);
    total += v;
    byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + v);
  }
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const rows = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  return (
    <>
      <form className="row card">
        <label>
          Месяц <input type="month" name="month" defaultValue={key} />
        </label>
        <button type="submit">Показать</button>
      </form>
      <div className="card">
        <p>
          Траты (с учётом коэффициента): <b>{rub(total)}</b> · Доходы:{' '}
          <b>{rub(incomes._sum.amountRub)}</b>
        </p>
        <table>
          <thead>
            <tr>
              <th>Категория</th>
              <th className="num">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, v]) => (
              <tr key={String(id)}>
                <td>{id ? names.get(id) : '—'}</td>
                <td className="num">{rub(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="muted">
            Нет трат за месяц. <Link href="/expenses">Добавить</Link>
          </p>
        )}
      </div>
    </>
  );
}
