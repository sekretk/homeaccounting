'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';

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
  const d = date(form, 'date');
  const data = {
    title: str(form, 'title')!,
    date: d,
    status: form.get('status') === 'planned' || !d ? 'planned' : 'done',
    mileage:
      num(form, 'mileage') == null ? null : Math.round(num(form, 'mileage')!),
    partsCost: num(form, 'partsCost'),
    laborCost: num(form, 'laborCost'),
    total:
      num(form, 'total') ??
      (num(form, 'partsCost') == null && num(form, 'laborCost') == null
        ? null
        : (num(form, 'partsCost') ?? 0) + (num(form, 'laborCost') ?? 0)),
    counterpartyId: /^\d+$/.test(String(form.get('counterpartyId') ?? ''))
      ? Number(form.get('counterpartyId'))
      : null,
    comment: str(form, 'comment'),
  };
  const incident = id
    ? await prisma.vehicleIncident.update({ where: { id }, data })
    : await prisma.vehicleIncident.create({ data: { ...data, vehicleId } });
  revalidatePath(`/garage/${vehicleId}`);
  if (!id) redirect(`/garage/${vehicleId}/records/${incident.id}`);
  revalidatePath(`/garage/${vehicleId}/records/${id}`);
}

/** To-do → done today (keeps everything else). */
export async function completeIncident(form: FormData) {
  await requireUser();
  const id = Number(form.get('id'));
  const i = await prisma.vehicleIncident.update({
    where: { id },
    data: {
      status: 'done',
      date: new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z'),
    },
  });
  revalidatePath(`/garage/${i.vehicleId}`);
  revalidatePath(`/garage/${i.vehicleId}/records/${id}`);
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
