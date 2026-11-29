'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/auth';
import { createDict, isDict, updateDict } from './dict';

const HEX = /^#[0-9a-f]{6}$/i;

export async function addDictItem(form: FormData) {
  await requireUser();
  const k = String(form.get('dict'));
  const name = String(form.get('name') ?? '').trim();
  if (!isDict(k) || !name) return;
  try {
    await createDict(k, name, String(form.get('extra') ?? ''));
  } catch {
    /* duplicate name: unique constraint — nothing to add */
  }
  revalidatePath(`/admin/${k}`);
}

/** Save-on-blur / toggle from the admin list. Returns an error message for the client. */
export async function saveDictItem(
  dict: string,
  id: number,
  data: { name?: string; archived?: boolean; color?: string },
) {
  await requireUser();
  if (!isDict(dict)) return { error: 'Unknown dictionary' };
  if (data.name !== undefined && !data.name.trim())
    return { error: 'Name cannot be empty' };
  if (data.color !== undefined && !HEX.test(data.color))
    return { error: 'Invalid color' };
  try {
    await updateDict(dict, id, { ...data, name: data.name?.trim() });
  } catch {
    return { error: 'That name is already used' };
  }
  revalidatePath(`/admin/${dict}`);
  return { ok: true };
}

/** Make a bank the default one (only one at a time). */
export async function setDefaultBank(id: number) {
  await requireUser();
  const { prisma } = await import('@homeaccounting/db');
  await prisma.$transaction([
    prisma.bank.updateMany({
      where: { isDefault: true },
      data: { isDefault: false },
    }),
    prisma.bank.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath('/admin/banks');
  return { ok: true };
}

/** Click on a swatch: switch a project's or source's color to another random palette color. */
export async function shuffleColor(kind: 'projects' | 'sources', id: number) {
  await requireUser();
  const { prisma } = await import('@homeaccounting/db');
  const { randomColor } = await import('@/lib/colors');
  const current =
    kind === 'projects'
      ? (await prisma.project.findUnique({ where: { id } }))?.color
      : (await prisma.incomeSource.findUnique({ where: { id } }))?.color;
  const color = randomColor(current);
  if (kind === 'projects')
    await prisma.project.update({ where: { id }, data: { color } });
  else await prisma.incomeSource.update({ where: { id }, data: { color } });
  revalidatePath(`/admin/${kind}`);
  return color;
}
