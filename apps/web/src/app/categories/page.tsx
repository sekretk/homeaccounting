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

async function createCategory(form: FormData) {
  'use server';
  await requireUser();
  const name = String(form.get('name') ?? '').trim();
  if (!name) return;
  await prisma.category.create({
    data: { name, parentId: optId(form.get('parentId')) },
  });
  revalidatePath('/categories');
}

async function updateCategory(form: FormData) {
  'use server';
  await requireUser();
  const id = Number(form.get('id'));
  const parentId = optId(form.get('parentId'));
  const all = await prisma.category.findMany({
    select: { id: true, name: true, parentId: true },
  });
  if (!validParent(all, id, parentId))
    throw new Error('A category cannot be its own descendant');
  await prisma.category.update({
    where: { id },
    data: {
      name: String(form.get('name')).trim(),
      parentId,
      archived: form.get('archived') === 'on',
    },
  });
  revalidatePath('/categories');
}

export default async function CategoriesPage() {
  await requireUser();
  const categories = await prisma.category.findMany({
    include: { _count: { select: { expenses: true } } },
  });
  const roots = buildTree(categories);
  return (
    <>
      <h1>Categories</h1>
      <form action={createCategory} className="row card">
        <input name="name" placeholder="Name" required />
        <TreeSelect name="parentId" roots={roots} placeholder="No parent" />
        <button type="submit">Create</button>
      </form>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Category</th>
              <th className="num">Count</th>
            </tr>
          </thead>
          <tbody>
            {flatten(roots).map((c) => (
              <tr key={c.id} className={c.archived ? 'muted' : undefined}>
                <td>
                  <details>
                    <summary>
                      {indent(c.depth)}
                      {c.depth ? c.name : <b>{c.name}</b>}
                      {c.archived && ' (archived)'}
                    </summary>
                    <form
                      action={updateCategory}
                      className="row"
                      style={{ marginTop: 8 }}
                    >
                      <input type="hidden" name="id" value={c.id} />
                      <input name="name" defaultValue={c.name} required />
                      <TreeSelect
                        name="parentId"
                        roots={roots}
                        placeholder="No parent"
                        defaultValue={c.parentId}
                        exclude={subtreeIds(categories, c.id)}
                      />
                      <label>
                        <input
                          type="checkbox"
                          name="archived"
                          defaultChecked={c.archived}
                        />{' '}
                        archived
                      </label>
                      <button type="submit">Save</button>
                    </form>
                  </details>
                </td>
                <td className="num">{c._count.expenses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
