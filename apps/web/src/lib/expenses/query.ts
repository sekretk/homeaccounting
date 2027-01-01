import { prisma, type Prisma } from '@homeaccounting/db';
import { projectColor } from '@/lib/colors';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';

/** Serializable expense row for the client list. */
export type ExpenseRow = {
  id: string;
  date: string;
  description: string;
  amount: number;
  coefficient: number;
  category: { id: number; name: string } | null;
  counterparty: { id: number; name: string } | null;
  bank: { id: number; name: string } | null;
  project: { id: number; name: string; color: string } | null;
  /** linked garage record (vehicle_incidents) */
  record: {
    id: number;
    title: string;
    vehicleId: number;
    vehicle: string;
  } | null;
};

const include = {
  category: true,
  counterparty: true,
  bank: true,
  project: true,
  incident: {
    select: {
      id: true,
      title: true,
      vehicleId: true,
      vehicle: { select: { name: true } },
    },
  },
} as const;
type WithRelations = Awaited<
  ReturnType<
    typeof prisma.expense.findFirstOrThrow<{ include: typeof include }>
  >
>;

export function toRow(e: WithRelations): ExpenseRow {
  const ref = (x: { id: number; name: string } | null) =>
    x ? { id: x.id, name: x.name } : null;
  return {
    id: e.id,
    date: e.date.toISOString().slice(0, 10),
    description: e.description,
    amount: Number(e.amount),
    coefficient: Number(e.coefficient),
    category: ref(e.category),
    counterparty: ref(e.counterparty),
    bank: ref(e.bank),
    project: e.project
      ? {
          id: e.project.id,
          name: e.project.name,
          color: projectColor(e.project),
        }
      : null,
    record: e.incident
      ? {
          id: e.incident.id,
          title: e.incident.title,
          vehicleId: e.incident.vehicleId,
          vehicle: e.incident.vehicle.name,
        }
      : null,
  };
}

/** Newest first; `cursor` = id of the last row already shown. */
export async function expensePage(
  cursor?: string | null,
  limit = EXPENSES_PAGE_SIZE,
  where: Prisma.ExpenseWhereInput = {},
) {
  const rows = await prisma.expense.findMany({
    where,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    include,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  return {
    rows: rows.slice(0, limit).map(toRow),
    nextCursor: rows.length > limit ? rows[limit - 1].id : null,
  };
}

export async function expenseRow(id: string) {
  return toRow(
    await prisma.expense.findUniqueOrThrow({ where: { id }, include }),
  );
}
