import Link from 'next/link';
import { requireUser } from '@/auth';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { day, rub } from '@/lib/format';
import { freshness, projectStats } from '@/lib/project-stats';
import { buildTree, flatten } from '@/lib/tree';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const STATUSES = {
  active: 'Active',
  finished: 'Finished',
  all: 'All',
} as const;
type Status = keyof typeof STATUSES;

export default async function ProjectsReport({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireUser();
  const raw = (await searchParams).status;
  const status: Status = raw === 'finished' || raw === 'all' ? raw : 'active';
  const { projects, own, rollup } = await projectStats();

  const visible = projects.filter((p) =>
    status === 'all'
      ? true
      : status === 'active'
        ? !p.finishedAt
        : !!p.finishedAt,
  );
  // Siblings sorted by freshness (latest expense in subtree), newest first.
  const roots = buildTree(
    visible,
    (a, b) =>
      freshness(rollup.get(b.id), b.createdAt) -
      freshness(rollup.get(a.id), a.createdAt),
  );
  const grand = roots.reduce((s, r) => s + (rollup.get(r.id)?.total ?? 0), 0);
  const max = Math.max(1, ...roots.map((r) => rollup.get(r.id)?.total ?? 0));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{`${visible.length} projects · ${rub(grand)} total · newest activity first`}</p>
        {
          <div className="inline-flex rounded-lg bg-muted p-1">
            {(Object.keys(STATUSES) as Status[]).map((s) => (
              <Link
                key={s}
                href={`/reports/projects?status=${s}`}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  s === status
                    ? 'bg-background shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {STATUSES[s]}
              </Link>
            ))}
          </div>
        }
      </div>
      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Project</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  Expenses
                </TableHead>
                <TableHead className="hidden pr-4 md:table-cell">
                  Period
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {flatten(roots).map((p) => {
                const r = rollup.get(p.id);
                const o = own.get(p.id);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="pl-4">
                      <div
                        className="flex items-center gap-2"
                        style={{ paddingLeft: p.depth * 20 }}
                      >
                        {p.depth > 0 && (
                          <span className="text-muted-foreground">└</span>
                        )}
                        <Link
                          href={`/reports/projects/${p.id}`}
                          className={cn(
                            'hover:underline',
                            p.depth === 0 && 'font-medium',
                          )}
                        >
                          {p.name}
                        </Link>
                        {p.finishedAt && (
                          <Badge variant="outline">finished</Badge>
                        )}
                      </div>
                      {p.depth === 0 && (
                        <div className="mt-1.5 h-1.5 max-w-64 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/70"
                            style={{
                              width: `${((r?.total ?? 0) / max) * 100}%`,
                            }}
                          />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {rub(r?.total)}
                      {o && r && o.total !== r.total && (
                        <div className="text-xs text-muted-foreground">
                          {rub(o.total)} direct
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums sm:table-cell">
                      {r?.count ?? 0}
                    </TableCell>
                    <TableCell className="hidden pr-4 text-sm whitespace-nowrap text-muted-foreground md:table-cell">
                      {r?.first ? `${day(r.first)} → ${day(r.last)}` : '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {!visible.length && (
            <p className="p-6 text-sm text-muted-foreground">No projects.</p>
          )}
        </CardContent>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        Amounts are coefficient-adjusted; totals include sub-projects.
      </p>
    </>
  );
}
