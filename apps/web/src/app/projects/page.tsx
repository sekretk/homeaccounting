import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { TreeSelect } from '@/components/TreeSelect';
import {
  buildTree,
  flatten,
  indent,
  subtreeIds,
  validParent,
} from '@/lib/tree';

export const dynamic = 'force-dynamic';

const optId = (v: FormDataEntryValue | null) => (v ? Number(v) : null);

async function createProject(form: FormData) {
  'use server';
  await requireUser();
  const name = String(form.get('name') ?? '').trim();
  if (!name) return;
  await prisma.project.create({
    data: {
      name,
      description: String(form.get('description') ?? '').trim() || null,
      parentId: optId(form.get('parentId')),
    },
  });
  revalidatePath('/projects');
}

async function updateProject(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const parentId = optId(form.get('parentId'));
  const all = await prisma.project.findMany({
    select: { id: true, name: true, parentId: true },
  });
  if (!validParent(all, id, parentId))
    throw new Error('Нельзя сделать проект потомком самого себя');
  await prisma.project.update({
    where: { id },
    data: {
      name: String(form.get('name')).trim(),
      description: String(form.get('description') ?? '').trim() || null,
      parentId,
    },
  });
  revalidatePath('/projects');
}

async function toggleFinished(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const p = await prisma.project.findUniqueOrThrow({ where: { id } });
  await prisma.project.update({
    where: { id },
    data: { finishedAt: p.finishedAt ? null : new Date() },
  });
  revalidatePath('/projects');
}

export default async function ProjectsPage() {
  await requireUser();
  const projects = await prisma.project.findMany({
    include: { _count: { select: { expenses: true } } },
  });
  const roots = buildTree(projects);
  return (
    <>
      <h1>Проекты</h1>
      <form action={createProject} className="row card">
        <input name="name" placeholder="Название" required />
        <input name="description" placeholder="Описание" />
        <TreeSelect name="parentId" roots={roots} placeholder="Без родителя" />
        <button type="submit">Создать</button>
      </form>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Проект</th>
              <th className="num">Трат</th>
              <th>Статус</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {flatten(roots).map((p) => (
              <tr key={p.id} className={p.finishedAt ? 'muted' : undefined}>
                <td>
                  <details>
                    <summary>
                      {indent(p.depth)}
                      <b>{p.name}</b>
                      {p.description && (
                        <span className="muted"> — {p.description}</span>
                      )}
                    </summary>
                    <form
                      action={updateProject}
                      className="row"
                      style={{ marginTop: 8 }}
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <input name="name" defaultValue={p.name} required />
                      <input
                        name="description"
                        defaultValue={p.description ?? ''}
                        placeholder="Описание"
                      />
                      <TreeSelect
                        name="parentId"
                        roots={roots}
                        placeholder="Без родителя"
                        defaultValue={p.parentId}
                        exclude={subtreeIds(projects, p.id)}
                      />
                      <button type="submit">Сохранить</button>
                    </form>
                  </details>
                </td>
                <td className="num">
                  <Link href={`/reports/projects/${p.id}`}>
                    {p._count.expenses}
                  </Link>
                </td>
                <td>
                  {p.finishedAt
                    ? `завершён ${p.finishedAt.toISOString().slice(0, 10)}`
                    : 'активный'}
                </td>
                <td>
                  <form action={toggleFinished}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit">
                      {p.finishedAt ? 'Возобновить' : 'Завершить'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!projects.length && <p className="muted">Проектов пока нет.</p>}
      </div>
    </>
  );
}
