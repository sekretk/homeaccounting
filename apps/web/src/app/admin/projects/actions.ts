'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { checkParent } from '@/lib/two-levels';
import { randomColor } from '@/lib/colors';

type Result = { ok: true } | { ok: false; error: string };

export async function createProject(input: {
  name: string;
  description: string;
  parentId: string;
}): Promise<Result> {
  await requireUser();
  const name = input.name.trim();
  if (!name) return { ok: false, error: 'Name is required' };
  const parentId = /^\d+$/.test(input.parentId) ? Number(input.parentId) : null;
  const err = await checkParent('project', null, parentId);
  if (err) return { ok: false, error: err };
  try {
    await prisma.project.create({
      data: {
        name,
        description: input.description.trim() || null,
        parentId,
        color: randomColor(),
      },
    });
  } catch {
    return { ok: false, error: 'A project with this name already exists' };
  }
  revalidatePath('/admin/projects');
  return { ok: true };
}

/** Inline edit (save on blur/change). */
export async function updateProjectField(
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
    data = { description: value.trim() || null };
  } else {
    const parentId = /^\d+$/.test(value) ? Number(value) : null;
    const err = await checkParent('project', id, parentId);
    if (err) return { ok: false, error: err };
    data = { parentId };
  }
  try {
    await prisma.project.update({ where: { id }, data });
  } catch {
    return { ok: false, error: 'A project with this name already exists' };
  }
  revalidatePath('/admin/projects');
  return { ok: true };
}

export async function toggleProjectFinished(id: number): Promise<Result> {
  await requireUser();
  const p = await prisma.project.findUniqueOrThrow({ where: { id } });
  await prisma.project.update({
    where: { id },
    data: { finishedAt: p.finishedAt ? null : new Date() },
  });
  revalidatePath('/admin/projects');
  return { ok: true };
}

export async function deleteProject(id: number): Promise<Result> {
  await requireUser();
  const p = await prisma.project.findUnique({
    where: { id },
    include: { _count: { select: { expenses: true, children: true } } },
  });
  if (!p) return { ok: true };
  if (p._count.children)
    return { ok: false, error: 'Delete or move its sub-projects first' };
  if (p._count.expenses)
    return { ok: false, error: 'Used by expenses — finish it instead' };
  await prisma.project.delete({ where: { id } });
  revalidatePath('/admin/projects');
  return { ok: true };
}
