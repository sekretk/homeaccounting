'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import {
  createFromValue,
  NAME_KINDS,
  processPending,
  saveMapping,
  type NameKind,
} from '@homeaccounting/db/import';
import { requireUser } from '@/auth';

const kindOf = (v: FormDataEntryValue | null): NameKind => {
  const k = String(v) as NameKind;
  if (!NAME_KINDS.includes(k)) throw new Error('bad kind');
  return k;
};

async function findByName(
  kind: NameKind,
  name: string,
): Promise<number | null> {
  const where = { name: { equals: name.trim(), mode: 'insensitive' as const } };
  const row =
    kind === 'category'
      ? await prisma.category.findFirst({ where })
      : kind === 'project'
        ? await prisma.project.findFirst({ where })
        : kind === 'bank'
          ? await prisma.bank.findFirst({ where })
          : kind === 'counterparty'
            ? await prisma.counterparty.findFirst({ where })
            : await prisma.incomeSource.findFirst({ where });
  return row?.id ?? null;
}

/** Map an unknown name to an existing entity (typed name), for every row using it. */
export async function mapValue(form: FormData) {
  await requireUser();
  const kind = kindOf(form.get('kind'));
  const value = String(form.get('value'));
  const target = String(form.get('target') ?? '').trim();
  if (!target) return;
  const id = await findByName(kind, target);
  if (id == null)
    throw new Error(`No ${kind} named “${target}”. Use “Create” to add it.`);
  await saveMapping(kind, value, id);
  revalidatePath('/import');
}

export async function createValue(form: FormData) {
  await requireUser();
  await createFromValue(kindOf(form.get('kind')), String(form.get('value')));
  revalidatePath('/import');
}

export async function clearValue(form: FormData) {
  await requireUser();
  await saveMapping(kindOf(form.get('kind')), String(form.get('value')), null);
  revalidatePath('/import');
}

const FIELDS = [
  'date',
  'description',
  'amount',
  'coefficient',
  'category',
  'counterparty',
  'bank',
  'project',
  'tags',
  'source',
] as const;

/** Save hand-edited fields of one row and try to import it. */
export async function updateRow(form: FormData) {
  await requireUser();
  const id = Number(form.get('id'));
  const data: Record<string, string | null> = {};
  for (const f of FIELDS)
    if (form.has(f)) data[f] = String(form.get(f) ?? '').trim() || null;
  await prisma.importRow.update({ where: { id, status: 'pending' }, data });
  await processPending([id]);
  revalidatePath('/import');
}

export async function discardRow(form: FormData) {
  await requireUser();
  await prisma.importRow.update({
    where: { id: Number(form.get('id')), status: 'pending' },
    data: { status: 'discarded' },
  });
  revalidatePath('/import');
}

export async function discardSheet(form: FormData) {
  await requireUser();
  await prisma.importRow.updateMany({
    where: { sheet: String(form.get('sheet')), status: 'pending' },
    data: { status: 'discarded' },
  });
  revalidatePath('/import');
}

export async function restoreSheet(form: FormData) {
  await requireUser();
  const rows = await prisma.importRow.findMany({
    where: { sheet: String(form.get('sheet')), status: 'discarded' },
    select: { id: true },
  });
  await prisma.importRow.updateMany({
    where: { id: { in: rows.map((r) => r.id) } },
    data: { status: 'pending' },
  });
  await processPending(rows.map((r) => r.id));
  revalidatePath('/import');
}

export async function reprocessAll() {
  await requireUser();
  await processPending();
  revalidatePath('/import');
}
