import Link from 'next/link';
import { requireUser } from '@/auth';
import { rub } from '@/lib/format';
import { freshness, projectStats } from '@/lib/project-stats';
import { buildTree, flatten, indent } from '@/lib/tree';

export const dynamic = 'force-dynamic';

const STATUSES = {
  active: 'Активные',
  finished: 'Завершённые',
  all: 'Все',
} as const;
type Status = keyof typeof STATUSES;
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '—');

export default async function ProjectsReport({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireUser();
  const raw = (await searchParams).status;
  const status: Status = raw === 'finished' || raw === 'all' ? raw : 'active';
  const { projects, own, rollup } = await projectStats();

  const visible = projects.filter((p) =>
    status === 'all'
      ? true
      : status === 'active'
        ? !p.finishedAt
        : !!p.finishedAt,
  );
  // Sort siblings by freshness (latest expense in subtree), newest first.
  const roots = buildTree(
    visible,
    (a, b) =>
      freshness(rollup.get(b.id), b.createdAt) -
      freshness(rollup.get(a.id), a.createdAt),
  );
  const grand = roots.reduce((s, r) => s + (rollup.get(r.id)?.total ?? 0), 0);

  return (
    <>
      <h1>Траты по проектам</h1>
      <nav className="row card" style={{ display: 'flex', gap: 12 }}>
        {(Object.keys(STATUSES) as Status[]).map((s) =>
          s === status ? (
            <b key={s}>{STATUSES[s]}</b>
          ) : (
            <Link key={s} href={`/reports?status=${s}`}>
              {STATUSES[s]}
            </Link>
          ),
        )}
        <span className="muted" style={{ marginLeft: 'auto' }}>
          Итого: <b>{rub(grand)}</b>
        </span>
      </nav>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Проект</th>
              <th className="num">Всего</th>
              <th className="num">Напрямую</th>
              <th className="num">Трат</th>
              <th>Первая</th>
              <th>Последняя</th>
            </tr>
          </thead>
          <tbody>
            {flatten(roots).map((p) => {
              const r = rollup.get(p.id);
              const o = own.get(p.id);
              return (
                <tr key={p.id}>
                  <td>
                    {indent(p.depth)}
                    <Link href={`/reports/projects/${p.id}`}>
                      {p.depth ? p.name : <b>{p.name}</b>}
                    </Link>
                    {p.finishedAt && <span className="muted"> ✓</span>}
                  </td>
                  <td className="num">{rub(r?.total)}</td>
                  <td className="num muted">
                    {o && r && o.total !== r.total ? rub(o.total) : ''}
                  </td>
                  <td className="num">{r?.count ?? 0}</td>
                  <td>{day(r?.first ?? null)}</td>
                  <td>{day(r?.last ?? null)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!visible.length && <p className="muted">Нет проектов.</p>}
        <p className="muted">
          Суммы с учётом коэффициента; «Всего» включает подпроекты. Сортировка —
          по дате последней траты.
        </p>
      </div>
    </>
  );
}
