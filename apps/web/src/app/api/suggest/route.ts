import { NextResponse } from 'next/server';
import { prisma, Prisma } from '@homeaccounting/db';
import { auth, isAllowed } from '@/auth';
import { projectColor } from '@/lib/colors';
import {
  SUGGEST_SORT_WINDOW,
  SUGGEST_TOP_COUNT,
  SUGGEST_TOP_WINDOW,
} from '@/lib/config';
import { RECORD_STATUS_LABEL, recordStatus } from '@/lib/records-shared';

const KINDS = {
  category: { column: 'category_id', table: 'categories' },
  counterparty: { column: 'counterparty_id', table: 'counterparties' },
  bank: { column: 'bank_id', table: 'banks' },
  project: { column: 'project_id', table: 'projects' },
  source: { column: 'source_id', table: 'income_sources' },
} as const;
type Kind = keyof typeof KINDS;

export type SuggestOption = {
  id: number;
  name: string;
  color?: string;
  uses: number;
};
export type SuggestResponse = {
  options: SuggestOption[];
  top: number[];
  /** bank marked default in Admin → Banks */
  defaultId?: number;
};

/** How often each id was used among the last `window` expenses. */
async function usage(kind: Kind, window: number) {
  const col = Prisma.raw(KINDS[kind].column);
  // income sources are counted over incomes, everything else over expenses
  const from = Prisma.raw(kind === 'source' ? 'incomes' : 'expenses');
  const rows = await prisma.$queryRaw<{ id: number; uses: bigint }[]>`
    SELECT ${col} AS id, COUNT(*) AS uses
    FROM (SELECT ${col} FROM ${from} ORDER BY date DESC, created_at DESC LIMIT ${window}) recent
    WHERE ${col} IS NOT NULL GROUP BY 1`;
  return new Map(rows.map((r) => [r.id, Number(r.uses)]));
}

/** Garage records to link a spend to: not fixed, planned, then done (newest first); archived vehicles last. */
async function recordOptions(): Promise<SuggestOption[]> {
  const rows = await prisma.vehicleIncident.findMany({
    select: {
      id: true,
      title: true,
      status: true,
      date: true,
      vehicle: { select: { name: true, archived: true } },
    },
    orderBy: [{ date: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
  });
  const rank = (r: (typeof rows)[number]) =>
    (r.vehicle.archived ? 10 : 0) +
    ['open', 'planned', 'done'].indexOf(recordStatus(r.status));
  return rows
    .sort((a, b) => rank(a) - rank(b))
    .map((r) => {
      const status = recordStatus(r.status);
      const note =
        status === 'done'
          ? r.date?.toISOString().slice(0, 10)
          : RECORD_STATUS_LABEL[status].toLowerCase();
      return {
        id: r.id,
        name: `${r.vehicle.name}: ${r.title}${note ? ` · ${note}` : ''}`,
        uses: 0,
      };
    });
}

/**
 * GET /api/suggest?kind=category|counterparty|bank|project|source|record
 * options: every selectable entry, sorted by uses in the last SUGGEST_SORT_WINDOW expenses, then name.
 * top: ids of the SUGGEST_TOP_COUNT most used in the last SUGGEST_TOP_WINDOW expenses.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const param = new URL(req.url).searchParams.get('kind');
  if (param === 'record')
    return NextResponse.json({
      options: await recordOptions(),
      top: [],
    } satisfies SuggestResponse);
  const kind = param as Kind;
  if (!(kind in KINDS))
    return NextResponse.json({ error: 'unknown kind' }, { status: 400 });

  const [items, sortUse, topUse] = await Promise.all([
    kind === 'category'
      ? prisma.category.findMany({ where: { archived: false } })
      : kind === 'counterparty'
        ? prisma.counterparty.findMany({ where: { archived: false } })
        : kind === 'bank'
          ? prisma.bank.findMany({ where: { archived: false } })
          : kind === 'source'
            ? prisma.incomeSource.findMany({ where: { archived: false } })
            : prisma.project.findMany({ where: { finishedAt: null } }),
    usage(kind, SUGGEST_SORT_WINDOW),
    usage(kind, SUGGEST_TOP_WINDOW),
  ]);
  const options: SuggestOption[] = items
    .map((i) => ({
      id: i.id,
      name: i.name,
      uses: sortUse.get(i.id) ?? 0,
      ...('color' in i
        ? { color: projectColor(i as { id: number; color: string | null }) }
        : {}),
    }))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, 'ru'));
  const selectable = new Set(options.map((o) => o.id));
  const top = [...topUse.entries()]
    .filter(([id]) => selectable.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, SUGGEST_TOP_COUNT)
    .map(([id]) => id);
  const defaultId =
    kind === 'bank'
      ? items.find((i) => 'isDefault' in i && i.isDefault)?.id
      : undefined;
  return NextResponse.json({
    options,
    top,
    defaultId,
  } satisfies SuggestResponse);
}
