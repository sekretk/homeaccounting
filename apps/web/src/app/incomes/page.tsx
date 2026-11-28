import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { rub, today } from '@/lib/format';

export const dynamic = 'force-dynamic';

async function addIncome(form: FormData) {
  'use server';
  const user = await requireUser();
  const dec = (k: string) => (form.get(k) ? String(form.get(k)) : null);
  await prisma.income.create({
    data: {
      date: new Date(String(form.get('date'))),
      description: String(form.get('description') ?? ''),
      sourceId: form.get('sourceId') ? Number(form.get('sourceId')) : null,
      amountRub: dec('amountRub'),
      amountUsd: dec('amountUsd'),
      comment: dec('comment'),
      createdById: user.id,
    },
  });
  revalidatePath('/incomes');
}

export default async function IncomesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  await requireUser();
  const year = Number((await searchParams).year) || new Date().getFullYear();
  const [items, sources] = await Promise.all([
    prisma.income.findMany({
      where: {
        date: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
      orderBy: { date: 'desc' },
      include: { source: true },
    }),
    prisma.incomeSource.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const total = items.reduce((s, i) => s + Number(i.amountRub ?? 0), 0);
  return (
    <>
      <form action={addIncome} className="row card">
        <input type="date" name="date" defaultValue={today()} required />
        <input name="description" placeholder="Описание" required />
        <select name="sourceId">
          <option value="">Источник</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          name="amountRub"
          type="number"
          step="0.01"
          placeholder="Сумма, ₽"
        />
        <input name="amountUsd" type="number" step="0.01" placeholder="USD" />
        <input name="comment" placeholder="Комментарий" />
        <button type="submit">Добавить</button>
      </form>
      <form className="row card">
        <label>
          Год{' '}
          <input
            type="number"
            name="year"
            defaultValue={year}
            style={{ width: 90 }}
          />
        </label>
        <button type="submit">Показать</button>
      </form>
      <div className="card scroll">
        <p>
          Итого за {year}: <b>{rub(total)}</b>
        </p>
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Описание</th>
              <th>Источник</th>
              <th className="num">₽</th>
              <th className="num">USD</th>
              <th>Налог оплачен</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.date.toISOString().slice(0, 10)}</td>
                <td>{i.description}</td>
                <td>{i.source?.name}</td>
                <td className="num">
                  {i.amountRub != null ? rub(i.amountRub) : ''}
                </td>
                <td className="num">
                  {i.amountUsd != null ? Number(i.amountUsd) : ''}
                </td>
                <td>{i.taxPaid ? 'да' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
