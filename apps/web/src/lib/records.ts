import { prisma } from '@homeaccounting/db';
import {
  isRecordStatus,
  RECORD_STATUSES,
  type RecordStatus,
} from './records-shared';

/** A garage record (vehicle_incidents) as the form and the API send it: text, empty = not set. */
export type RecordInput = {
  title: string;
  status: string;
  date: string;
  mileage: string;
  partsCost: string;
  laborCost: string;
  /** empty = parts + labour */
  total: string;
  counterpartyId: string;
  comment: string;
};

type RecordData = {
  title: string;
  status: RecordStatus;
  date: Date | null;
  mileage: number | null;
  partsCost: number | null;
  laborCost: number | null;
  total: number | null;
  counterpartyId: number | null;
  comment: string | null;
};

const num = (v: string) => {
  const t = v.trim().replace(',', '.').replace(/\s/g, '');
  return t ? Number(t) : null;
};

/** Validate a record → Prisma data (without the vehicle). */
export async function recordData(
  input: RecordInput,
): Promise<{ data: RecordData } | { error: string }> {
  const title = input.title.trim();
  if (!title) return { error: 'Title is required' };
  const { status } = input;
  if (!isRecordStatus(status))
    return { error: `Status must be one of: ${RECORD_STATUSES.join(', ')}` };
  const date = input.date.trim();
  if (
    date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
  )
    return { error: 'Date must be YYYY-MM-DD' };
  if (status === 'done' && !date)
    return { error: 'A done record needs a date' };
  const mileage = num(input.mileage);
  const partsCost = num(input.partsCost);
  const laborCost = num(input.laborCost);
  const total = num(input.total);
  for (const [name, n] of Object.entries({
    mileage,
    partsCost,
    laborCost,
    total,
  }))
    if (n != null && (!Number.isFinite(n) || n < 0))
      return { error: `${name} must be a non-negative number` };
  const cp = input.counterpartyId.trim();
  if (
    cp &&
    !(
      /^\d+$/.test(cp) &&
      (await prisma.counterparty.count({ where: { id: Number(cp) } }))
    )
  )
    return { error: 'Choose a counterparty from the list' };
  return {
    data: {
      title,
      status,
      date: date ? new Date(`${date}T00:00:00Z`) : null,
      mileage: mileage == null ? null : Math.round(mileage),
      partsCost,
      laborCost,
      total:
        total ??
        (partsCost == null && laborCost == null
          ? null
          : (partsCost ?? 0) + (laborCost ?? 0)),
      counterpartyId: cp ? Number(cp) : null,
      comment: input.comment.trim() || null,
    },
  };
}

/**
 * `noticed_date` after a status change: fixing an open problem moves its date there (the record's
 * own date becomes the fix date); reopening clears it.
 */
export function noticedDate(
  prev: { status: string; date: Date | null; noticedDate: Date | null },
  status: RecordStatus,
) {
  if (status === 'open') return null;
  return prev.status === 'open' && status === 'done'
    ? prev.date
    : prev.noticedDate;
}

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
const n = (v: unknown) => (v == null ? null : Number(v));

/** Records as JSON for the API, newest first (undated on top), with their linked expenses. */
export async function recordRows(where: {
  id?: number;
  vehicleId?: number;
  status?: string;
}) {
  const rows = await prisma.vehicleIncident.findMany({
    where,
    include: {
      counterparty: { select: { id: true, name: true } },
      vehicle: { select: { id: true, name: true } },
      expenses: {
        select: { id: true, date: true, description: true, amount: true },
        orderBy: { date: 'asc' },
      },
    },
    orderBy: [{ date: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }],
  });
  return rows.map((r) => ({
    id: r.id,
    vehicle: r.vehicle,
    title: r.title,
    status: r.status,
    date: day(r.date),
    noticedDate: day(r.noticedDate),
    mileage: r.mileage,
    partsCost: n(r.partsCost),
    laborCost: n(r.laborCost),
    total: n(r.total),
    counterparty: r.counterparty,
    comment: r.comment,
    expenses: r.expenses.map((e) => ({
      id: e.id,
      date: day(e.date),
      description: e.description,
      amount: Number(e.amount),
    })),
  }));
}
