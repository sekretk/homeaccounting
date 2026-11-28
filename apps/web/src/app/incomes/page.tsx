import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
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
import { rub, rubExact, today } from '@/lib/format';

export const dynamic = 'force-dynamic';

async function addIncome(form: FormData) {
  'use server';
  const user = await requireUser();
  const dec = (k: string) => (form.get(k) ? String(form.get(k)) : null);
  await prisma.income.create({
    data: {
      date: new Date(String(form.get('date'))),
      description: String(form.get('description') ?? ''),
      sourceId: form.get('sourceId') ? Number(form.get('sourceId')) : null,
      amountRub: dec('amountRub'),
      amountUsd: dec('amountUsd'),
      comment: dec('comment'),
      createdById: user.id,
    },
  });
  revalidatePath('/incomes');
}

export default async function IncomesPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  await requireUser();
  const year = Number((await searchParams).year) || new Date().getFullYear();
  const [items, sources] = await Promise.all([
    prisma.income.findMany({
      where: {
        date: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
      orderBy: { date: 'desc' },
      include: { source: true },
    }),
    prisma.incomeSource.findMany({ orderBy: { name: 'asc' } }),
  ]);
  const total = items.reduce((s, i) => s + Number(i.amountRub ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Incomes"
        description={`${items.length} incomes · ${rub(total)} in ${year}`}
        actions={
          <div className="flex items-center gap-1">
            <Button
              asChild
              variant="outline"
              size="icon"
              aria-label="Previous year"
            >
              <Link href={`/incomes?year=${year - 1}`}>
                <ChevronLeft />
              </Link>
            </Button>
            <span className="min-w-16 text-center text-sm font-medium">
              {year}
            </span>
            <Button
              asChild
              variant="outline"
              size="icon"
              aria-label="Next year"
            >
              <Link href={`/incomes?year=${year + 1}`}>
                <ChevronRight />
              </Link>
            </Button>
          </div>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add income</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={addIncome}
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
                placeholder="Salary, cashback…"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Source</Label>
              <NativeSelect name="sourceId" aria-label="Source">
                <option value="">Source</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="amountRub">Amount, ₽</Label>
              <Input
                id="amountRub"
                name="amountRub"
                type="number"
                step="0.01"
                inputMode="decimal"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="amountUsd">Amount, $</Label>
              <Input
                id="amountUsd"
                name="amountUsd"
                type="number"
                step="0.01"
                inputMode="decimal"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="comment">Comment</Label>
              <Input id="comment" name="comment" />
            </div>
            <div className="flex items-end">
              <SubmitButton className="w-full">Add income</SubmitButton>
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
                <TableHead className="text-right">₽</TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  $
                </TableHead>
                <TableHead className="hidden pr-4 md:table-cell">Tax</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="pl-4 whitespace-nowrap text-muted-foreground">
                    {i.date.toISOString().slice(5, 10)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{i.description}</div>
                    {i.source && (
                      <Badge variant="secondary" className="mt-1">
                        {i.source.name}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {i.amountRub != null ? rubExact(i.amountRub) : ''}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {i.amountUsd != null
                      ? Number(i.amountUsd).toLocaleString('en-US')
                      : ''}
                  </TableCell>
                  <TableCell className="hidden pr-4 md:table-cell">
                    {i.taxPaid ? <Badge variant="outline">paid</Badge> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!items.length && (
            <p className="p-6 text-sm text-muted-foreground">
              No incomes in {year}.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
