'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';

type Result = { ok: true } | { ok: false; error: string };

/**
 * Categories have two levels only: a parent must be a root category, and a category that has
 * sub-categories can't become a sub-category itself.
 */
async function checkParent(
  id: number | null,
  parentId: number | null,
): Promise<string | null> {
  if (parentId == null) return null;
  if (id != null && parentId === id)
    return 'A category cannot be its own parent';
  const parent = await prisma.category.findUnique({ where: { id: parentId } });
  if (!parent) return 'Parent not found';
  if (parent.parentId != null)
    return 'Only top-level categories can have sub-categories';
  if (id != null && (await prisma.category.count({ where: { parentId: id } })))
    return 'This category has sub-categories, so it must stay top-level';
  return null;
}

export async function createCategory(input: {
  name: string;
  description: string;
  parentId: string;
}): Promise<Result> {
  await requireUser();
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Name is required' };
  const parentId = /^\d+$/.test(input.parentId) ? Number(input.parentId) : null;
  const err = await checkParent(null, parentId);
  if (err) return { ok: false, error: err };
  try {
    await prisma.category.create({
      data: {
        name,
        parentId,
      },
    });
  } catch {
    return { ok: false, error: 'A category with this name already exists' };
  }
  revalidatePath('/admin/categories');
  return { ok: true };
}

/** Inline edit (save on blur/change). */
export async function updateCategoryField(
  id: number,
  field: 'name' | 'description' | 'parentId',
  value: string,
): Promise<Result> {
  await requireUser();
  let data: Record<string, unknown>;
  if (field === 'name') {
    if (!value.trim()) return { ok: false, error: 'Name is required' };
    data = { name: value.trim() };
  } else if (field === 'description') {
    return { ok: true };
  } else {
    const parentId = /^\d+$/.test(value) ? Number(value) : null;
    const err = await checkParent(id, parentId);
    if (err) return { ok: false, error: err };
    data = { parentId };
  }
  try {
    await prisma.category.update({ where: { id }, data });
  } catch {
    return { ok: false, error: 'A category with this name already exists' };
  }
  revalidatePath('/admin/categories');
  return { ok: true };
}

export async function toggleCategoryArchived(id: number): Promise<Result> {
  await requireUser();
  const p = await prisma.category.findUniqueOrThrow({ where: { id } });
  await prisma.category.update({
    where: { id },
    data: { archived: !p.archived },
  });
  revalidatePath('/admin/categories');
  return { ok: true };
}

export async function deleteCategory(id: number): Promise<Result> {
  await requireUser();
  const p = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { expenses: true, children: true } } },
  });
  if (!p) return { ok: true };
  if (p._count.children)
    return { ok: false, error: 'Delete or move its sub-categories first' };
  if (p._count.expenses)
    return { ok: false, error: 'Used by expenses — archive it instead' };
  await prisma.category.delete({ where: { id } });
  revalidatePath('/admin/categories');
  return { ok: true };
}
