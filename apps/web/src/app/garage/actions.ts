'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { noticedDate, recordData } from '@/lib/records';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null;
const num = (f: FormData, k: string) => {
  const v = str(f, k);
  if (v == null) return null;
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : null;
};
const date = (f: FormData, k: string) => {
  const v = str(f, k);
  return v ? new Date(`${v}T00:00:00Z`) : null;
};

export async function createVehicle(form: FormData) {
  await requireUser();
  const v = await prisma.vehicle.create({
    data: {
      name: str(form, 'name')!,
      kind: str(form, 'kind') === 'moto' ? 'moto' : 'car',
      model: str(form, 'model'),
      purchaseDate: date(form, 'purchaseDate'),
      purchasePrice: num(form, 'purchasePrice'),
    },
  });
  redirect(`/garage/${v.id}`);
}

export async function updateVehicle(form: FormData) {
  await requireUser();
  const id = Number(form.get('id'));
  await prisma.vehicle.update({
    where: { id },
    data: {
      name: str(form, 'name')!,
      model: str(form, 'model'),
      vin: str(form, 'vin'),
      purchaseDate: date(form, 'purchaseDate'),
      purchasePrice: num(form, 'purchasePrice'),
      currentPrice: num(form, 'currentPrice'),
      archived: form.get('archived') === 'on',
      notes: str(form, 'notes'),
      color: str(form, 'color'),
      options: str(form, 'options'),
      purchaseMileage:
        num(form, 'purchaseMileage') == null
          ? null
          : Math.round(num(form, 'purchaseMileage')!),
    },
  });
  revalidatePath(`/garage/${id}`);
  revalidatePath('/garage');
}

export async function saveIncident(form: FormData) {
  await requireUser();
  const id = form.get('id') ? Number(form.get('id')) : null;
  const vehicleId = Number(form.get('vehicleId'));
  const text = (k: string) => String(form.get(k) ?? '');
  const day = text('date').trim();
  const status = text('status');
  const r = await recordData({
    title: text('title'),
    // no date yet → can't be done, keep it as a plan
    status: status === 'done' && !day ? 'planned' : status,
    date: day,
    mileage: text('mileage'),
    partsCost: text('partsCost'),
    laborCost: text('laborCost'),
    total: text('total'),
    counterpartyId: text('counterpartyId'),
    comment: text('comment'),
  });
  if ('error' in r) throw new Error(r.error);
  if (!id) {
    const created = await prisma.vehicleIncident.create({
      data: { ...r.data, vehicleId },
    });
    revalidatePath(`/garage/${vehicleId}`);
    redirect(`/garage/${vehicleId}/records/${created.id}`);
  }
  const prev = await prisma.vehicleIncident.findUniqueOrThrow({
    where: { id },
  });
  await prisma.vehicleIncident.update({
    where: { id },
    data: { ...r.data, noticedDate: noticedDate(prev, r.data.status) },
  });
  revalidatePath(`/garage/${vehicleId}`);
  revalidatePath(`/garage/${vehicleId}/records/${id}`);
}

/** Planned or not fixed → done today (keeps everything else, incl. when a problem was noticed). */
export async function completeIncident(form: FormData) {
  await requireUser();
  const id = Number(form.get('id'));
  const prev = await prisma.vehicleIncident.findUniqueOrThrow({
    where: { id },
  });
  await prisma.vehicleIncident.update({
    where: { id },
    data: {
      status: 'done',
      date: new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z'),
      noticedDate: noticedDate(prev, 'done'),
    },
  });
  revalidatePath(`/garage/${prev.vehicleId}`);
  revalidatePath(`/garage/${prev.vehicleId}/records/${id}`);
}

export async function deleteIncident(form: FormData) {
  await requireUser();
  const i = await prisma.vehicleIncident.delete({
    where: { id: Number(form.get('id')) },
  });
  redirect(`/garage/${i.vehicleId}`);
}

export async function linkExpense(form: FormData) {
  await requireUser();
  const incidentId = Number(form.get('incidentId'));
  await prisma.expense.update({
    where: { id: String(form.get('expenseId')) },
    data: { incidentId },
  });
  revalidatePath(`/garage/${form.get('vehicleId')}/records/${incidentId}`);
}

export async function unlinkExpense(form: FormData) {
  await requireUser();
  await prisma.expense.update({
    where: { id: String(form.get('expenseId')) },
    data: { incidentId: null },
  });
  revalidatePath(
    `/garage/${form.get('vehicleId')}/records/${form.get('incidentId')}`,
  );
}
