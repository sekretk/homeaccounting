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
    throw new Error('A project cannot be its own descendant');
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
      <h1>Projects</h1>
      <form action={createProject} className="row card">
        <input name="name" placeholder="Name" required />
        <input name="description" placeholder="Description" />
        <TreeSelect name="parentId" roots={roots} placeholder="No parent" />
        <button type="submit">Create</button>
      </form>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th className="num">Count</th>
              <th>Status</th>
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
                        placeholder="Description"
                      />
                      <TreeSelect
                        name="parentId"
                        roots={roots}
                        placeholder="No parent"
                        defaultValue={p.parentId}
                        exclude={subtreeIds(projects, p.id)}
                      />
                      <button type="submit">Save</button>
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
                    ? `finished ${p.finishedAt.toISOString().slice(0, 10)}`
                    : 'active'}
                </td>
                <td>
                  <form action={toggleFinished}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit">
                      {p.finishedAt ? 'Reopen' : 'Finish'}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!projects.length && <p className="muted">No projects yet.</p>}
      </div>
    </>
  );
}
