import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import { ChevronLeft } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { rub, rubExact } from '@/lib/format';
import { subtreeIds } from '@/lib/tree';

export const dynamic = 'force-dynamic';

export default async function ProjectReport({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const id = Number((await params).id);
  const [all, project] = await Promise.all([
    prisma.project.findMany({
      select: { id: true, name: true, parentId: true },
    }),
    prisma.project.findUnique({ where: { id }, include: { parent: true } }),
  ]);
  if (!project) notFound();

  const ids = [...subtreeIds(all, id)];
  const expenses = await prisma.expense.findMany({
    where: { projectId: { in: ids } },
    orderBy: { date: 'desc' },
    include: { category: true, counterparty: true, project: true },
  });
  const byCategory = new Map<string, number>();
  let total = 0;
  for (const e of expenses) {
    const v = Number(e.amount) * Number(e.coefficient);
    total += v;
    const k = e.category?.name ?? 'Uncategorised';
    byCategory.set(k, (byCategory.get(k) ?? 0) + v);
  }
  const cats = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/reports/projects">
            <ChevronLeft /> All projects
          </Link>
        </Button>
        {project.parent && (
          <Link
            className="text-muted-foreground hover:underline"
            href={`/reports/projects/${project.parent.id}`}
          >
            in {project.parent.name}
          </Link>
        )}
      </div>
      <PageHeader
        title={project.name}
        description={
          <>
            {project.description && (
              <span className="block">{project.description}</span>
            )}
            {rub(total)} · {expenses.length} expenses
            {ids.length > 1 &&
              ` · incl. ${ids.length - 1} sub-project${ids.length > 2 ? 's' : ''}`}
          </>
        }
        actions={
          project.finishedAt ? (
            <Badge variant="outline">finished</Badge>
          ) : (
            <Badge>active</Badge>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>By category</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {cats.map(([k, v]) => (
              <div key={k} className="grid gap-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate">{k}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {rub(v)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(v / (cats[0]?.[1] || 1)) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {!cats.length && (
              <p className="text-sm text-muted-foreground">No expenses yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="pr-4 text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="pl-4 whitespace-nowrap text-muted-foreground">
                      {e.date.toISOString().slice(0, 10)}
                    </TableCell>
                    <TableCell>
                      <div>{e.description}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {e.category && (
                          <Badge variant="secondary">{e.category.name}</Badge>
                        )}
                        {e.projectId !== id && e.project && (
                          <Badge variant="outline">{e.project.name}</Badge>
                        )}
                        {e.counterparty && (
                          <span className="text-xs text-muted-foreground">
                            {e.counterparty.name}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4 text-right whitespace-nowrap tabular-nums">
                      {rubExact(e.amount)}
                      {Number(e.coefficient) !== 1 && (
                        <div className="text-xs text-muted-foreground">
                          ×{Number(e.coefficient)}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
