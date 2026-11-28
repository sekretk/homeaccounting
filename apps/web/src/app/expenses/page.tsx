import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { Trash2 } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { MonthNav } from '@/components/month-nav';
import { TreeSelect } from '@/components/TreeSelect';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { monthRange, rub, rubExact, today } from '@/lib/format';
import { buildTree } from '@/lib/tree';

export const dynamic = 'force-dynamic';

async function addExpense(form: FormData) {
  'use server';
  const user = await requireUser();
  const id = (k: string) => (form.get(k) ? Number(form.get(k)) : null);
  const counterpartyName = String(form.get('counterparty') ?? '').trim();
  const counterparty = counterpartyName
    ? await prisma.counterparty.upsert({
        where: { name: counterpartyName },
        create: { name: counterpartyName },
        update: {},
      })
    : null;
  await prisma.expense.create({
    data: {
      date: new Date(String(form.get('date'))),
      description: String(form.get('description') ?? ''),
      amount: String(form.get('amount')),
      coefficient: String(form.get('coefficient') || '1'),
      categoryId: id('categoryId'),
      bankId: id('bankId'),
      projectId: id('projectId'),
      counterpartyId: counterparty?.id ?? null,
      createdById: user.id,
    },
  });
  revalidatePath('/expenses');
}

async function deleteExpense(form: FormData) {
  'use server';
  await requireUser();
  await prisma.expense.delete({ where: { id: String(form.get('id')) } });
  revalidatePath('/expenses');
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireUser();
  const m = monthRange((await searchParams).month);
  const [items, categories, banks, projects, counterparties] =
    await Promise.all([
      prisma.expense.findMany({
        where: { date: { gte: m.from, lt: m.to } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          category: true,
          bank: true,
          project: true,
          counterparty: true,
        },
      }),
      prisma.category.findMany({ where: { archived: false } }),
      prisma.bank.findMany({
        where: { archived: false },
        orderBy: { name: 'asc' },
      }),
      prisma.project.findMany({ where: { finishedAt: null } }),
      prisma.counterparty.findMany({ orderBy: { name: 'asc' } }),
    ]);
  const total = items.reduce(
    (s, e) => s + Number(e.amount) * Number(e.coefficient),
    0,
  );

  return (
    <>
      <PageHeader
        title="Expenses"
        description={`${items.length} expenses · ${rub(total)} (coefficient-adjusted)`}
        actions={
          <MonthNav
            path="/expenses"
            label={m.label}
            prev={m.prev}
            next={m.next}
          />
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add expense</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={addExpense}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                name="date"
                defaultValue={today()}
                required
              />
            </div>
            <div className="grid gap-1.5 lg:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                name="description"
                placeholder="What was it?"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="amount">Amount, ₽</Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                inputMode="decimal"
                placeholder="0"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Category</Label>
              <TreeSelect
                name="categoryId"
                roots={buildTree(categories)}
                placeholder="Category"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="counterparty">Counterparty</Label>
              <Input
                id="counterparty"
                name="counterparty"
                placeholder="Shop, person…"
                list="cp"
                autoComplete="off"
              />
              <datalist id="cp">
                {counterparties.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div className="grid gap-1.5">
              <Label>Bank</Label>
              <NativeSelect name="bankId" aria-label="Bank">
                <option value="">Bank</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label>Project</Label>
              <TreeSelect
                name="projectId"
                roots={buildTree(projects)}
                placeholder="No project"
              />
            </div>
            <div className="grid gap-1.5">
              <Label
                htmlFor="coefficient"
                title="Share of the spend that counts for the household"
              >
                Coefficient
              </Label>
              <Input
                id="coefficient"
                name="coefficient"
                type="number"
                step="0.01"
                min="0"
                max="1"
                defaultValue="1"
              />
            </div>
            <div className="flex items-end sm:col-span-2 lg:col-span-3 lg:justify-end">
              <SubmitButton className="w-full lg:w-auto">
                Add expense
              </SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="hidden md:table-cell">
                  Counterparty
                </TableHead>
                <TableHead className="w-10 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="pl-4 whitespace-nowrap text-muted-foreground">
                    {e.date.toISOString().slice(5, 10)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{e.description}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {e.category && (
                        <Badge variant="secondary">{e.category.name}</Badge>
                      )}
                      {e.project && (
                        <Badge variant="outline">{e.project.name}</Badge>
                      )}
                      {e.bank && (
                        <Badge
                          variant="ghost"
                          className="text-muted-foreground"
                        >
                          {e.bank.name}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {rubExact(e.amount)}
                    {Number(e.coefficient) !== 1 && (
                      <div className="text-xs text-muted-foreground">
                        ×{Number(e.coefficient)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {e.counterparty?.name}
                  </TableCell>
                  <TableCell className="pr-4">
                    <form action={deleteExpense}>
                      <input type="hidden" name="id" value={e.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Delete expense"
                        title="Delete"
                      >
                        <Trash2 />
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!items.length && (
            <p className="p-6 text-sm text-muted-foreground">
              No expenses in {m.label}.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
