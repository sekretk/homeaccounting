import { prisma } from '@homeaccounting/db';
import { createDict, updateDict } from '@/app/admin/dict';
import { randomColor } from '@/lib/colors';
import { checkParent } from '@/lib/two-levels';
import { ApiError, ref, type Body } from './route';

/** URL segment → what it is. Vehicles are managed in the app (they need an icon and details). */
const KINDS = {
  categories: 'category',
  projects: 'project',
  counterparties: 'counterparty',
  banks: 'bank',
  sources: 'source',
} as const;
type Kind = keyof typeof KINDS;

export function dictKind(v: string): Kind {
  if (!Object.hasOwn(KINDS, v))
    throw new ApiError(
      404,
      `Unknown dictionary. One of: ${Object.keys(KINDS).join(', ')}`,
    );
  return v as Kind;
}

const isTree = (k: Kind): k is 'categories' | 'projects' =>
  k === 'categories' || k === 'projects';

export const dictFields = (k: Kind, editing: boolean) => [
  'name',
  ...(isTree(k) ? ['parent'] : []),
  ...(editing ? ['archived'] : []),
];

/** Create (id null) or change an entry. `archived` on a project means finished. */
export async function saveDict(k: Kind, id: number | null, b: Body) {
  const name = b.name?.trim();
  if (id == null ? !name : b.name !== undefined && !name)
    throw new ApiError(400, 'Name is required');
  if (name && /^\d+$/.test(name))
    throw new ApiError(400, 'A name of digits only would be read as an id');
  // names are matched without case in the API, so "Cafe" next to "cafe" would be ambiguous
  if (name) {
    const same = await sameName(k, name);
    if (same.some((x) => x.id !== id))
      throw new ApiError(409, `"${name}" already exists (id ${same[0].id})`);
  }
  const archived = b.archived === undefined ? undefined : b.archived === 'true';
  if (!isTree(k)) {
    const r =
      id == null
        ? await createDict(k, name!)
        : await updateDict(k, id, { name, archived });
    return { id: r.id, name: r.name, archived: r.archived };
  }
  let parentId: number | null | undefined;
  if (b.parent !== undefined) {
    parentId = b.parent ? Number(await ref(KINDS[k], b.parent)) : null;
    const err = await checkParent(
      k === 'categories' ? 'category' : 'project',
      id,
      parentId,
    );
    if (err) throw new ApiError(400, err);
  }
  if (k === 'categories') {
    const r =
      id == null
        ? await prisma.category.create({ data: { name: name!, parentId } })
        : await prisma.category.update({
            where: { id },
            data: { name, parentId, archived },
          });
    return {
      id: r.id,
      name: r.name,
      parentId: r.parentId,
      archived: r.archived,
    };
  }
  const r =
    id == null
      ? await prisma.project.create({
          data: { name: name!, parentId, color: randomColor() },
        })
      : await prisma.project.update({
          where: { id },
          data: {
            name,
            parentId,
            finishedAt:
              archived === undefined ? undefined : archived ? new Date() : null,
          },
        });
  return {
    id: r.id,
    name: r.name,
    parentId: r.parentId,
    archived: r.finishedAt != null,
  };
}

function sameName(k: Kind, name: string) {
  const args = {
    where: { name: { equals: name, mode: 'insensitive' as const } },
    select: { id: true },
  };
  return {
    categories: () => prisma.category.findMany(args),
    projects: () => prisma.project.findMany(args),
    counterparties: () => prisma.counterparty.findMany(args),
    banks: () => prisma.bank.findMany(args),
    sources: () => prisma.incomeSource.findMany(args),
  }[k]();
}
