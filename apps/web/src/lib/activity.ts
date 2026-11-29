import { Prisma, prisma } from '@homeaccounting/db';

/** How far back "recent activity" looks when ordering admin dictionaries. */
export const ACTIVITY_WINDOW_MONTHS = 3;

export type Activity = { recent: number; last: number };

/** Where a dictionary entry is used: table + FK column (+ date column). Fixed list → safe to inline. */
const SOURCES = {
  'expenses.project_id': ['expenses', 'project_id'],
  'expenses.category_id': ['expenses', 'category_id'],
  'expenses.bank_id': ['expenses', 'bank_id'],
  'expenses.counterparty_id': ['expenses', 'counterparty_id'],
  'incomes.source_id': ['incomes', 'source_id'],
  'vehicle_incidents.vehicle_id': ['vehicle_incidents', 'vehicle_id'],
  'vehicle_incidents.counterparty_id': ['vehicle_incidents', 'counterparty_id'],
} as const;
export type ActivitySource = keyof typeof SOURCES;

/** Per id: uses within the window and the latest use date (ms), summed over the given sources. */
export async function activity(
  ...sources: ActivitySource[]
): Promise<Map<number, Activity>> {
  const out = new Map<number, Activity>();
  for (const s of sources) {
    const [table, col] = SOURCES[s];
    const rows = await prisma.$queryRaw<
      { id: number; recent: bigint; last: Date | null }[]
    >`SELECT ${Prisma.raw(col)} AS id,
             count(*) FILTER (WHERE date >= current_date - ${Prisma.raw(`interval '${ACTIVITY_WINDOW_MONTHS} months'`)}) AS recent,
             max(date) AS last
        FROM ${Prisma.raw(table)}
       WHERE ${Prisma.raw(col)} IS NOT NULL
       GROUP BY 1`;
    for (const r of rows) {
      const a = out.get(r.id) ?? { recent: 0, last: 0 };
      a.recent += Number(r.recent);
      a.last = Math.max(a.last, r.last ? r.last.getTime() : 0);
      out.set(r.id, a);
    }
  }
  return out;
}

/** Most used in the window first, then most recently used, then by name. */
export function byActivity<T extends { id: number; name: string }>(
  act: Map<number, Activity>,
) {
  return (a: T, b: T) => {
    const x = act.get(a.id) ?? { recent: 0, last: 0 };
    const y = act.get(b.id) ?? { recent: 0, last: 0 };
    return (
      y.recent - x.recent ||
      y.last - x.last ||
      a.name.localeCompare(b.name, 'ru')
    );
  };
}

/**
 * Order a two-level tree by activity: roots by their own + their children's activity, children
 * by their own. Returns a flat list (roots and children interleaved order is left to the table).
 */
export function orderTree<
  T extends { id: number; name: string; parentId: number | null },
>(rows: T[], act: Map<number, Activity>): T[] {
  const total = new Map(act);
  for (const r of rows) {
    if (r.parentId == null) continue;
    const own = act.get(r.id);
    if (!own) continue;
    const p = total.get(r.parentId) ?? { recent: 0, last: 0 };
    total.set(r.parentId, {
      recent: p.recent + own.recent,
      last: Math.max(p.last, own.last),
    });
  }
  return [...rows].sort(byActivity(total));
}
