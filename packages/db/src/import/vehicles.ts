/**
 * Vehicles + incidents in the import format (ADR 0003). Unlike expense rows they are not staged for
 * review: the vehicle log is already structured. Imports never overwrite data edited in the app
 * (vehicles by name, incidents by source sheet+row: ON CONFLICT DO NOTHING).
 */
import { prisma } from '../index';
import { parseDate, parseNumber } from './validate';

export type ImportIncident = {
  /** empty for planned incidents (open problems / to-dos) */
  date?: string | null;
  /** default: "done" when dated, "planned" when not */
  status?: 'done' | 'planned';
  mileage?: string | null;
  title: string;
  partsCost?: string | null;
  laborCost?: string | null;
  total?: string | null;
  counterparty?: string | null;
  comment?: string | null;
  sourceSheet: string;
  sourceRow: number;
};

export type ImportVehicle = {
  name: string;
  kind: 'car' | 'moto';
  model?: string | null;
  vin?: string | null;
  color?: string | null;
  purchaseDate?: string | null;
  purchasePrice?: string | null;
  currentPrice?: string | null;
  /** odometer when bought */
  purchaseMileage?: string | null;
  options?: string | null;
  archived?: boolean;
  notes?: string | null;
  incidents: ImportIncident[];
};

const num = (s: string | null | undefined) => parseNumber(s) ?? null;
const int = (s: string | null | undefined) => {
  const n = num(s);
  return n == null ? null : Math.round(n);
};

/** Incidents need a title; a date, if given, must be valid. No date → planned. */
export function validIncident(i: ImportIncident) {
  return !!i.title?.trim() && (!i.date || !!parseDate(i.date).date);
}
const statusOf = (i: ImportIncident) =>
  i.status ?? (i.date ? 'done' : 'planned');

const lit = (v: string | null | undefined) =>
  v == null ? 'NULL' : `'${v.replace(/\u0000/g, '').replace(/'/g, "''")}'`;
const n = (v: number | null) => (v == null ? 'NULL' : String(v));
const d = (s: string | null | undefined) => {
  const date = parseDate(s).date;
  return date ? `'${date.toISOString().slice(0, 10)}'` : 'NULL';
};

export function vehiclesSql(vehicles: ImportVehicle[] | undefined): string {
  if (!vehicles?.length) return '';
  const out: string[] = [];
  for (const v of vehicles) {
    out.push(
      `INSERT INTO vehicles (name, kind, model, vin, color, purchase_date, purchase_price, current_price, purchase_mileage, options, archived, notes)\n` +
        `VALUES (${lit(v.name)}, ${lit(v.kind)}, ${lit(v.model)}, ${lit(v.vin)}, ${lit(v.color)}, ${d(v.purchaseDate)}, ` +
        `${n(num(v.purchasePrice))}, ${n(num(v.currentPrice))}, ${n(int(v.purchaseMileage))}, ${lit(v.options)}, ${v.archived ? 'true' : 'false'}, ${lit(v.notes)})
` +
        `ON CONFLICT (name) DO NOTHING;`,
    );
    const rows = v.incidents.filter(validIncident);
    // incidents share the counterparties dictionary with expenses (ADR 0003)
    const cps = [
      ...new Map(
        rows
          .filter((r) => r.counterparty?.trim())
          .map((r) => [
            r.counterparty!.trim().toLowerCase(),
            r.counterparty!.trim(),
          ]),
      ).values(),
    ];
    if (cps.length)
      out.push(
        `INSERT INTO counterparties (name)\nSELECT n FROM (VALUES ${cps.map((c) => `(${lit(c)})`).join(', ')}) AS x(n)\n` +
          `WHERE NOT EXISTS (SELECT 1 FROM counterparties c WHERE lower(c.name) = lower(x.n))\nON CONFLICT (name) DO NOTHING;`,
      );
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      out.push(
        `INSERT INTO vehicle_incidents (vehicle_id, status, date, mileage, title, parts_cost, labor_cost, total, counterparty_id, comment, source_sheet, source_row)\n` +
          `SELECT v.id, x.status, x.date::date, x.mileage, x.title, x.parts_cost, x.labor_cost, x.total,
` +
          `  (SELECT c.id FROM counterparties c WHERE lower(c.name) = lower(trim(x.counterparty)) ORDER BY c.id LIMIT 1), x.comment, x.source_sheet, x.source_row\n` +
          `FROM vehicles v, (VALUES\n  ${chunk
            .map(
              (r) =>
                `(${lit(statusOf(r))}, ${d(r.date)}, ${n(int(r.mileage))}::int, ${lit(r.title.trim())}, ${n(num(r.partsCost))}::numeric, ${n(num(r.laborCost))}::numeric, ` +
                `${n(num(r.total))}::numeric, ${lit(r.counterparty)}, ${lit(r.comment)}, ${lit(r.sourceSheet)}, ${r.sourceRow})`,
            )
            .join(
              ',\n  ',
            )}\n) AS x(status, date, mileage, title, parts_cost, labor_cost, total, counterparty, comment, source_sheet, source_row)\n` +
          `WHERE v.name = ${lit(v.name)}\nON CONFLICT (source_sheet, source_row) DO NOTHING;`,
      );
    }
  }
  return out.join('\n\n');
}

/** Shared counterparties: case-insensitive match, created when missing. */
async function counterpartyId(name: string | null | undefined) {
  const n = name?.trim();
  if (!n) return null;
  const found = await prisma.counterparty.findFirst({
    where: { name: { equals: n, mode: 'insensitive' } },
  });
  return (found ?? (await prisma.counterparty.create({ data: { name: n } })))
    .id;
}

/** JSON path (dev seed). Same semantics as vehiclesSql. */
export async function stageVehicles(vehicles: ImportVehicle[] | undefined) {
  let incidents = 0;
  for (const v of vehicles ?? []) {
    const vehicle =
      (await prisma.vehicle.findUnique({ where: { name: v.name } })) ??
      (await prisma.vehicle.create({
        data: {
          name: v.name,
          kind: v.kind,
          model: v.model ?? null,
          vin: v.vin ?? null,
          color: v.color ?? null,
          purchaseDate: parseDate(v.purchaseDate).date ?? null,
          purchasePrice: num(v.purchasePrice),
          currentPrice: num(v.currentPrice),
          purchaseMileage: int(v.purchaseMileage),
          options: v.options ?? null,
          archived: !!v.archived,
          notes: v.notes ?? null,
        },
      }));
    const data = [];
    for (const i of v.incidents.filter(validIncident))
      data.push({
        vehicleId: vehicle.id,
        status: statusOf(i),
        date: i.date ? parseDate(i.date).date! : null,
        mileage: int(i.mileage),
        title: i.title.trim(),
        partsCost: num(i.partsCost),
        laborCost: num(i.laborCost),
        total: num(i.total),
        counterpartyId: await counterpartyId(i.counterparty),
        comment: i.comment ?? null,
        sourceSheet: i.sourceSheet,
        sourceRow: i.sourceRow,
      });
    const res = await prisma.vehicleIncident.createMany({
      data,
      skipDuplicates: true,
    });
    incidents += res.count;
  }
  return { vehicles: vehicles?.length ?? 0, incidents };
}

/**
 * Fill details of vehicles that already exist (by name) — only columns that are still empty, so
 * values edited in the app are never overwritten. Real values are personal: run via the operator
 * import (scripts/prod-import.sh data/vehicle-details.sql), never commit the generated file.
 */
export function vehicleDetailsSql(
  vehicles: ImportVehicle[] | undefined,
): string {
  return (vehicles ?? [])
    .map((v) => {
      const sets = [
        ['vin', lit(v.vin)],
        ['model', lit(v.model)],
        ['color', lit(v.color)],
        ['options', lit(v.options)],
        ['purchase_mileage', n(int(v.purchaseMileage))],
        ['purchase_price', n(num(v.purchasePrice))],
        ['current_price', n(num(v.currentPrice))],
      ].filter(([, val]) => val !== 'NULL');
      if (!sets.length) return '';
      return `UPDATE vehicles SET ${sets.map(([c, val]) => `${c} = COALESCE(${c}, ${val})`).join(', ')} WHERE name = ${lit(v.name)};`;
    })
    .filter(Boolean)
    .join('\n');
}
