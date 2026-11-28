'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { ExpenseList } from '@/app/expenses/expenses-client';
import { Combobox } from '@/components/combobox';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  filtersQuery,
  type ExpenseFilters,
} from '@/lib/expenses/filters-shared';
import type { ExpenseRow } from '@/lib/expenses/query';

type Summary = { count: number; sum: number; sumAdjusted: number };
const rub = (n: number) => `${Math.round(n).toLocaleString('en-US')} ₽`;

function Range({
  label,
  from,
  to,
  onFrom,
  onTo,
  type = 'number',
  step,
}: {
  label: string;
  from?: string;
  to?: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  type?: string;
  step?: string;
}) {
  return (
    <div
      className={cn('grid min-w-0 gap-1.5', type === 'date' && 'sm:col-span-2')}
    >
      <Label>{label}</Label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
        <Input
          type={type}
          step={step}
          inputMode={type === 'number' ? 'decimal' : undefined}
          value={from ?? ''}
          onChange={(e) => onFrom(e.target.value)}
          placeholder="from"
          aria-label={`${label} from`}
        />
        <span className="text-muted-foreground">–</span>
        <Input
          type={type}
          step={step}
          inputMode={type === 'number' ? 'decimal' : undefined}
          value={to ?? ''}
          onChange={(e) => onTo(e.target.value)}
          placeholder="to"
          aria-label={`${label} to`}
        />
      </div>
    </div>
  );
}

export function ExpenseReport({
  filters,
  initial,
  summary: initialSummary,
}: {
  filters: ExpenseFilters;
  initial: { rows: ExpenseRow[]; nextCursor: string | null };
  summary: Summary;
}) {
  const router = useRouter();
  const [f, setF] = useState<ExpenseFilters>(filters);
  const [summary, setSummary] = useState(initialSummary);
  const [open, setOpen] = useState(Object.keys(filters).length > 0);
  const set = (k: keyof ExpenseFilters) => (v: string) =>
    setF((x) => ({ ...x, [k]: v || undefined }));
  const qs = filtersQuery(filters);
  const apply = (next: ExpenseFilters) => {
    const clean = Object.fromEntries(
      Object.entries(next).filter(([, v]) => v),
    ) as ExpenseFilters;
    router.push(
      `/reports/expenses${Object.keys(clean).length ? `?${filtersQuery(clean)}` : ''}`,
    );
  };
  const active = Object.keys(filters).length;

  return (
    <>
      <Card className="mb-4">
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <span className="font-semibold tabular-nums">
                {summary.count.toLocaleString('en-US')}
              </span>{' '}
              expenses ·{' '}
              <span className="font-semibold tabular-nums">
                {rub(summary.sum)}
              </span>
              <span className="text-muted-foreground">
                {' '}
                · {rub(summary.sumAdjusted)} × coefficient
              </span>
            </div>
            <Button
              variant={active ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
            >
              <SlidersHorizontal /> Filters{active ? ` (${active})` : ''}
            </Button>
          </div>
          {open && (
            <form
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                apply(f);
              }}
            >
              <Range
                label="Date"
                type="date"
                from={f.from}
                to={f.to}
                onFrom={set('from')}
                onTo={set('to')}
              />
              <div className="grid gap-1.5">
                <Label htmlFor="f-q">Description contains</Label>
                <Input
                  id="f-q"
                  value={f.q ?? ''}
                  onChange={(e) => set('q')(e.target.value)}
                />
              </div>
              <Range
                label="Amount, ₽"
                from={f.amountMin}
                to={f.amountMax}
                onFrom={set('amountMin')}
                onTo={set('amountMax')}
              />
              <Range
                label="Coefficient"
                step="0.05"
                from={f.coefMin}
                to={f.coefMax}
                onFrom={set('coefMin')}
                onTo={set('coefMax')}
              />
              <div className="grid gap-1.5">
                <Label>Category (incl. sub-categories)</Label>
                <Combobox
                  kind="category"
                  value={f.category ?? ''}
                  onChange={set('category')}
                  placeholder="Any category"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Counterparty</Label>
                <Combobox
                  kind="counterparty"
                  value={f.counterparty ?? ''}
                  onChange={set('counterparty')}
                  placeholder="Any counterparty"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Bank</Label>
                <Combobox
                  kind="bank"
                  value={f.bank ?? ''}
                  onChange={set('bank')}
                  placeholder="Any bank"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Project</Label>
                <Combobox
                  kind="project"
                  value={f.project ?? ''}
                  onChange={set('project')}
                  placeholder="Any project"
                  allowNone
                  noneLabel="Without project"
                />
              </div>
              <div className="flex gap-2 sm:col-span-2 lg:col-span-4 lg:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => (setF({}), apply({}))}
                  disabled={!active && !Object.keys(f).length}
                >
                  <RotateCcw /> Reset
                </Button>
                <Button type="submit" className="flex-1 lg:flex-none">
                  Apply filters
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
      <ExpenseList
        initial={initial}
        url={`/api/expenses${qs ? `?${qs}` : ''}`}
        onChanged={() =>
          fetch(`/api/expenses/summary${qs ? `?${qs}` : ''}`)
            .then((r) => r.json())
            .then(setSummary)
        }
      />
    </>
  );
}
