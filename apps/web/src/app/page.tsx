import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { ArrowDownRight, ArrowUpRight, Plus } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { MonthNav } from '@/components/month-nav';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { monthRange, rub } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireUser();
  const m = monthRange((await searchParams).month);
  const where = { date: { gte: m.from, lt: m.to } };
  const prevRange = monthRange(m.prev);
  const [expenses, incomes, prevExpenses, categories] = await Promise.all([
    prisma.expense.findMany({
      where,
      select: {
        amount: true,
        coefficient: true,
        category: { select: { id: true, name: true, parentId: true } },
      },
    }),
    prisma.income.aggregate({ where, _sum: { amountRub: true } }),
    prisma.expense.findMany({
      where: { date: { gte: prevRange.from, lt: prevRange.to } },
      select: { amount: true, coefficient: true },
    }),
    prisma.category.findMany({
      select: { id: true, name: true, parentId: true },
    }),
  ]);

  // Roll sub-categories up into their top-level category.
  const byId = new Map(categories.map((c) => [c.id, c]));
  const top = (id: number | undefined) => {
    let c = id != null ? byId.get(id) : undefined;
    while (c?.parentId != null && byId.has(c.parentId))
      c = byId.get(c.parentId);
    return c?.name ?? 'Uncategorised';
  };
  const byCat = new Map<string, number>();
  let total = 0;
  for (const e of expenses) {
    const v = Number(e.amount) * Number(e.coefficient);
    total += v;
    const k = top(e.category?.id);
    byCat.set(k, (byCat.get(k) ?? 0) + v);
  }
  const prevTotal = prevExpenses.reduce(
    (s, e) => s + Number(e.amount) * Number(e.coefficient),
    0,
  );
  const income = Number(incomes._sum.amountRub ?? 0);
  const rows = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 1;
  const delta = prevTotal ? ((total - prevTotal) / prevTotal) * 100 : null;

  return (
    <>
      <PageHeader
        title="Overview"
        actions={
          <>
            <MonthNav path="/" label={m.label} prev={m.prev} next={m.next} />
            <Button asChild>
              <Link href="/expenses">
                <Plus /> Add expense
              </Link>
            </Button>
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Spent</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {rub(total)}
            </CardTitle>
          </CardHeader>
          {delta != null && (
            <CardContent className="flex items-center gap-1 text-xs text-muted-foreground">
              {delta > 0 ? (
                <ArrowUpRight className="size-3.5 text-rose-500" />
              ) : (
                <ArrowDownRight className="size-3.5 text-emerald-500" />
              )}
              {Math.abs(delta).toFixed(0)}% vs {prevRange.label}
            </CardContent>
          )}
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Income</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {rub(income)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Balance</CardDescription>
            <CardTitle
              className={`text-2xl tabular-nums ${income - total < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}
            >
              {rub(income - total)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Spending by category</CardTitle>
          <CardDescription>
            Coefficient-adjusted; sub-categories are rolled into their parent.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {rows.map(([name, v]) => (
            <div key={name} className="grid gap-1">
              <div className="flex justify-between text-sm">
                <span>{name}</span>
                <span className="tabular-nums text-muted-foreground">
                  {rub(v)} · {total ? ((v / total) * 100).toFixed(0) : 0}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(v / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
          {!rows.length && (
            <p className="text-sm text-muted-foreground">
              No expenses in {m.label}.{' '}
              <Link className="underline" href="/expenses">
                Add one
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
