import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { monthRange, rub, today } from '@/lib/format';
import { buildTree } from '@/lib/tree';
import { TreeSelect } from '@/components/TreeSelect';

export const dynamic = 'force-dynamic';

async function addExpense(form: FormData) {
  'use server';
  const user = await requireUser();
  const id = (k: string) => (form.get(k) ? Number(form.get(k)) : null);
  const counterpartyName = String(form.get('counterparty') ?? '').trim();
  const counterparty = counterpartyName
    ? await prisma.counterparty.upsert({
        where: { name: counterpartyName },
        create: { name: counterpartyName },
        update: {},
      })
    : null;
  await prisma.expense.create({
    data: {
      date: new Date(String(form.get('date'))),
      description: String(form.get('description') ?? ''),
      amount: String(form.get('amount')),
      coefficient: String(form.get('coefficient') || '1'),
      categoryId: id('categoryId'),
      bankId: id('bankId'),
      projectId: id('projectId'),
      counterpartyId: counterparty?.id ?? null,
      createdById: user.id,
    },
  });
  revalidatePath('/expenses');
}

async function deleteExpense(form: FormData) {
  'use server';
  await requireUser();
  await prisma.expense.delete({ where: { id: String(form.get('id')) } });
  revalidatePath('/expenses');
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireUser();
  const { from, to, key } = monthRange((await searchParams).month);
  const [items, categories, banks, projects, counterparties] =
    await Promise.all([
      prisma.expense.findMany({
        where: { date: { gte: from, lt: to } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          category: true,
          bank: true,
          project: true,
          counterparty: true,
        },
      }),
      prisma.category.findMany({
        where: { archived: false },
        orderBy: { name: 'asc' },
      }),
      prisma.bank.findMany({
        where: { archived: false },
        orderBy: { name: 'asc' },
      }),
      prisma.project.findMany({ where: { finishedAt: null } }),
      prisma.counterparty.findMany({ orderBy: { name: 'asc' } }),
    ]);
  return (
    <>
      <form action={addExpense} className="row card">
        <input type="date" name="date" defaultValue={today()} required />
        <input name="description" placeholder="Description" required />
        <input
          name="amount"
          type="number"
          step="0.01"
          placeholder="Amount"
          required
        />
        <TreeSelect
          name="categoryId"
          roots={buildTree(categories)}
          placeholder="Category"
        />
        <input name="counterparty" placeholder="Counterparty" list="cp" />
        <datalist id="cp">
          {counterparties.map((c) => (
            <option key={c.id} value={c.name} />
          ))}
        </datalist>
        <select name="bankId">
          <option value="">Bank</option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <TreeSelect
          name="projectId"
          roots={buildTree(projects)}
          placeholder="Project"
        />
        <input
          name="coefficient"
          type="number"
          step="0.01"
          min="0"
          max="1"
          defaultValue="1"
          style={{ width: 80 }}
          title="Coefficient"
        />
        <button type="submit">Add</button>
      </form>
      <form className="row card">
        <label>
          Month <input type="month" name="month" defaultValue={key} />
        </label>
        <button type="submit">Show</button>
      </form>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th className="num">Amount</th>
              <th>Category</th>
              <th>Counterparty</th>
              <th>Bank</th>
              <th className="num">Coef.</th>
              <th>Project</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td>{e.date.toISOString().slice(0, 10)}</td>
                <td>{e.description}</td>
                <td className="num">{rub(e.amount)}</td>
                <td>{e.category?.name}</td>
                <td>{e.counterparty?.name}</td>
                <td>{e.bank?.name}</td>
                <td className="num">{Number(e.coefficient)}</td>
                <td>{e.project?.name}</td>
                <td>
                  <form action={deleteExpense}>
                    <input type="hidden" name="id" value={e.id} />
                    <button type="submit" title="Delete">
                      ×
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
