import { prisma } from '@homeaccounting/db';

/**
 * Categories and projects have two levels only: a parent must be a root entry, and an entry that has
 * children can't become a child itself. Returns an error message or null.
 */
export async function checkParent(
  kind: 'category' | 'project',
  id: number | null,
  parentId: number | null,
): Promise<string | null> {
  if (parentId == null) return null;
  if (id != null && parentId === id)
    return `A ${kind} cannot be its own parent`;
  const parent =
    kind === 'category'
      ? await prisma.category.findUnique({ where: { id: parentId } })
      : await prisma.project.findUnique({ where: { id: parentId } });
  if (!parent) return 'Parent not found';
  const many = kind === 'category' ? 'categories' : 'projects';
  if (parent.parentId != null)
    return `Only top-level ${many} can have sub-${many}`;
  if (id == null) return null;
  const where = { parentId: id };
  const children =
    kind === 'category'
      ? await prisma.category.count({ where })
      : await prisma.project.count({ where });
  return children
    ? `This ${kind} has sub-${many}, so it must stay top-level`
    : null;
}
