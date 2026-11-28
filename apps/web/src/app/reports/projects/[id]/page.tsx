import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { rub } from '@/lib/format';
import { subtreeIds } from '@/lib/tree';

export const dynamic = 'force-dynamic';

export default async function ProjectReport({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const id = Number((await params).id);
  const all = await prisma.project.findMany({
    select: { id: true, name: true, parentId: true },
  });
  const project = await prisma.project.findUnique({
    where: { id },
    include: { parent: true },
  });
  if (!project) notFound();

  const ids = [...subtreeIds(all, id)];
  const expenses = await prisma.expense.findMany({
    where: { projectId: { in: ids } },
    orderBy: { date: 'desc' },
    include: { category: true, counterparty: true, project: true },
  });
  const byCategory = new Map<string, number>();
  let total = 0;
  for (const e of expenses) {
    const v = Number(e.amount) * Number(e.coefficient);
    total += v;
    const k = e.category?.name ?? '—';
    byCategory.set(k, (byCategory.get(k) ?? 0) + v);
  }

  return (
    <>
      <p>
        <Link href="/reports">← All projects</Link>
        {project.parent && (
          <>
            {' · '}
            <Link href={`/reports/projects/${project.parent.id}`}>
              {project.parent.name}
            </Link>
          </>
        )}
      </p>
      <h1>
        {project.name}{' '}
        {project.finishedAt && <span className="muted">(finished)</span>}
      </h1>
      {project.description && <p className="muted">{project.description}</p>}
      <div className="card">
        <p>
          Total: <b>{rub(total)}</b> · {expenses.length} expenses
          {ids.length > 1 && (
            <span className="muted">
              {' '}
              · including {ids.length - 1} sub-project(s)
            </span>
          )}
        </p>
        <table>
          <tbody>
            {[...byCategory.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td className="num">{rub(v)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th className="num">Amount</th>
              <th>Category</th>
              <th>Counterparty</th>
              {ids.length > 1 && <th>Sub-project</th>}
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}>
                <td>{e.date.toISOString().slice(0, 10)}</td>
                <td>{e.description}</td>
                <td className="num">
                  {rub(e.amount)}
                  {Number(e.coefficient) !== 1 && (
                    <span className="muted"> ×{Number(e.coefficient)}</span>
                  )}
                </td>
                <td>{e.category?.name}</td>
                <td>{e.counterparty?.name}</td>
                {ids.length > 1 && (
                  <td>{e.projectId !== id ? e.project?.name : ''}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
