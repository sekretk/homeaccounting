import { prisma } from '@homeaccounting/db';

export type VehicleStats = {
  serviceTotal: number;
  linkedTotal: number;
  months: number;
  servicePerMonth: number;
  /** purchase − current value (positive = lost value) */
  depreciation: number | null;
  ownershipPerMonth: number | null;
  ownershipPerYear: number | null;
  km: number | null;
  /** km driven per month between the first and last odometer readings in the log */
  kmPerMonth: number | null;
  servicePerKm: number | null;
  doneCount: number;
  plannedCount: number;
  /** problems noticed but not fixed */
  openCount: number;
  first: Date | null;
  last: Date | null;
  byYear: { year: number; total: number }[];
};

const n = (v: unknown) => (v == null ? null : Number(v));
const monthsBetween = (a: Date, b: Date) =>
  Math.max(
    1,
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
      (b.getUTCMonth() - a.getUTCMonth()) +
      1,
  );

/** Statistics mirroring the report blocks of Auto.xlsx, computed from the incident log. */
export function computeStats(
  v: {
    purchaseDate: Date | null;
    purchasePrice: unknown;
    currentPrice: unknown;
    archived: boolean;
  },
  incidents: {
    status: string;
    date: Date | null;
    mileage: number | null;
    total: unknown;
    partsCost: unknown;
    laborCost: unknown;
    linkedTotal: number;
  }[],
): VehicleStats {
  const done = incidents.filter((i) => i.status === 'done' && i.date);
  const cost = (i: (typeof incidents)[number]) =>
    n(i.total) ?? (n(i.partsCost) ?? 0) + (n(i.laborCost) ?? 0);
  const serviceTotal = done.reduce((s, i) => s + cost(i), 0);
  const linkedTotal = incidents.reduce((s, i) => s + i.linkedTotal, 0);
  const dates = done.map((i) => i.date!.getTime());
  const first =
    v.purchaseDate ?? (dates.length ? new Date(Math.min(...dates)) : null);
  const lastIncident = dates.length ? new Date(Math.max(...dates)) : null;
  const end = v.archived ? lastIncident : new Date();
  const months = first && end ? monthsBetween(first, end) : 1;
  const purchase = n(v.purchasePrice);
  const current = n(v.currentPrice);
  const depreciation =
    purchase != null && current != null ? purchase - current : null;
  const ownership = depreciation != null ? serviceTotal + depreciation : null;
  const miles = done
    .map((i) => i.mileage)
    .filter((m): m is number => m != null && m > 0);
  const km = miles.length > 1 ? Math.max(...miles) - Math.min(...miles) : null;
  const odo = done
    .filter((i) => i.mileage != null && i.mileage > 0)
    .map((i) => i.date!.getTime());
  const odoMonths =
    odo.length > 1
      ? monthsBetween(new Date(Math.min(...odo)), new Date(Math.max(...odo)))
      : null;
  const kmPerMonth = km != null && odoMonths ? km / odoMonths : null;
  const years = new Map<number, number>();
  for (const i of done)
    years.set(
      i.date!.getUTCFullYear(),
      (years.get(i.date!.getUTCFullYear()) ?? 0) + cost(i),
    );

  return {
    serviceTotal,
    linkedTotal,
    months,
    servicePerMonth: serviceTotal / months,
    depreciation,
    ownershipPerMonth: ownership != null ? ownership / months : null,
    ownershipPerYear: ownership != null ? (ownership / months) * 12 : null,
    km,
    kmPerMonth,
    servicePerKm: km ? serviceTotal / km : null,
    doneCount: done.length,
    plannedCount: incidents.filter((i) => i.status === 'planned').length,
    openCount: incidents.filter((i) => i.status === 'open').length,
    first,
    last: lastIncident,
    byYear: [...years.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([year, total]) => ({ year, total })),
  };
}

/** Linked household expenses per incident (coefficient-adjusted). */
export async function linkedTotals(incidentIds: number[]) {
  if (!incidentIds.length)
    return new Map<number, { total: number; count: number }>();
  const rows = await prisma.$queryRaw<
    { incident_id: number; total: string; count: bigint }[]
  >`
    SELECT incident_id, SUM(amount * coefficient) AS total, COUNT(*) AS count
    FROM expenses WHERE incident_id = ANY(${incidentIds}::int[]) GROUP BY incident_id`;
  return new Map(
    rows.map((r) => [
      r.incident_id,
      { total: Number(r.total), count: Number(r.count) },
    ]),
  );
}
