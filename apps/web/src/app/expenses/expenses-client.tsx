'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Combobox, NONE, SuggestChips } from '@/components/combobox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { groupByDay, useInfiniteList } from '@/hooks/use-infinite-list';
import { refreshSuggestions, useSuggest } from '@/hooks/use-suggest';
import { dayLabel, localDay, shiftDay } from '@/lib/dates';
import { badgeStyle } from '@/lib/colors';
import type { ExpenseInput } from '@/lib/expenses/input';
import type { ExpenseRow } from '@/lib/expenses/query';
import { cn } from '@/lib/utils';
import { createExpense, deleteExpense, updateExpenseField } from './actions';

const money = (n: number) =>
  `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ₽`;

// ---------- add form ----------

const EMPTY = (date: string): ExpenseInput => ({
  date,
  description: '',
  amount: '',
  coefficient: '1',
  categoryId: '',
  counterpartyId: '',
  bankId: '',
  projectId: '',
  recordId: NONE,
});

function AddExpense({ onAdded }: { onAdded: (row: ExpenseRow) => void }) {
  const [form, setForm] = useState<ExpenseInput>(() => EMPTY(localDay()));
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof ExpenseInput) => (v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const today = localDay();
  const missing = (k: keyof ExpenseInput) => tried && !form[k].trim();
  // preselect the default bank (Admin → Banks) whenever the bank is empty
  const defaultBank = useSuggest('bank')?.defaultId;
  useEffect(() => {
    if (defaultBank && !form.bankId)
      setForm((f) => ({ ...f, bankId: String(defaultBank) }));
  }, [defaultBank, form.bankId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    const empty = (Object.keys(form) as (keyof ExpenseInput)[]).filter(
      (k) => !form[k].trim(),
    );
    if (empty.length) return setError('All fields are required');
    start(async () => {
      const r = await createExpense(form);
      if (!r.ok) return setError(r.error);
      onAdded(r.row);
      refreshSuggestions();
      setError(null);
      setTried(false);
      // keep date/bank/counterparty context for quick multi-entry; clear the rest
      setForm((f) => ({
        ...EMPTY(f.date),
        bankId: f.bankId,
        counterpartyId: f.counterpartyId,
      }));
    });
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Add expense</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={submit}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          noValidate
        >
          <div className="grid gap-1.5">
            <Label htmlFor="add-date">Date</Label>
            <div className="flex gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Previous day"
                onClick={() => set('date')(shiftDay(form.date, -1))}
              >
                <ChevronLeft />
              </Button>
              <Input
                id="add-date"
                type="date"
                max={today}
                value={form.date}
                onChange={(e) => set('date')(e.target.value)}
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Next day"
                disabled={form.date >= today}
                onClick={() => set('date')(shiftDay(form.date, 1))}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
          <div className="grid gap-1.5 lg:col-span-2">
            <Label htmlFor="add-description">Description</Label>
            <Input
              id="add-description"
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
              placeholder="What was it?"
              aria-invalid={missing('description') || undefined}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-amount">Amount, ₽</Label>
            <Input
              id="add-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value)}
              placeholder="0"
              aria-invalid={missing('amount') || undefined}
            />
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Category</Label>
            <Combobox
              kind="category"
              value={form.categoryId}
              onChange={set('categoryId')}
              placeholder="Choose category"
              invalid={missing('categoryId')}
            />
            <SuggestChips
              kind="category"
              value={form.categoryId}
              onPick={set('categoryId')}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Counterparty</Label>
            <Combobox
              kind="counterparty"
              value={form.counterpartyId}
              onChange={set('counterpartyId')}
              placeholder="Choose counterparty"
              invalid={missing('counterpartyId')}
            />
            <SuggestChips
              kind="counterparty"
              value={form.counterpartyId}
              onPick={set('counterpartyId')}
            />
          </div>

          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Bank</Label>
            <Combobox
              kind="bank"
              value={form.bankId}
              onChange={set('bankId')}
              placeholder="Choose bank"
              invalid={missing('bankId')}
            />
            <SuggestChips
              kind="bank"
              value={form.bankId}
              onPick={set('bankId')}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Project</Label>
            <Combobox
              kind="project"
              value={form.projectId}
              onChange={set('projectId')}
              placeholder="Choose project"
              allowNone
              noneLabel="No project"
              invalid={missing('projectId')}
            />
            <SuggestChips
              kind="project"
              value={form.projectId}
              onPick={set('projectId')}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label>Garage record (optional)</Label>
            <Combobox
              kind="record"
              value={form.recordId}
              onChange={set('recordId')}
              placeholder="Choose garage record"
              allowNone
              noneLabel="Not about a vehicle"
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label className="flex justify-between">
              <span title="Share of the spend that counts for the household">
                Coefficient
              </span>
              <span className="tabular-nums text-muted-foreground">
                {Number(form.coefficient).toFixed(2)}
              </span>
            </Label>
            <Slider
              className="py-2.5"
              min={0}
              max={1}
              step={0.05}
              value={[Number(form.coefficient)]}
              onValueChange={([v]) => set('coefficient')(String(v))}
              aria-label="Coefficient"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4">
              {error}
            </p>
          )}
          <div className="sm:col-span-2 lg:col-span-4 lg:flex lg:justify-end">
            <Button
              type="submit"
              disabled={pending}
              className="w-full lg:w-auto"
            >
              {pending && <Loader2 className="animate-spin" />} Add expense
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// ---------- list row: view / inline edit ----------

function RowEditor({
  row,
  onSaved,
  onDone,
}: {
  row: ExpenseRow;
  onSaved: (r: ExpenseRow) => void;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (
    name: keyof ExpenseInput,
    value: string,
    current: string,
  ) => {
    if (value === current) return;
    setSaving(true);
    const r = await updateExpenseField(row.id, name, value);
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setError(null);
    onSaved(r.row);
  };
  const [coef, setCoef] = useState(row.coefficient);
  const id = (x: { id: number } | null) => (x ? String(x.id) : '');

  return (
    <div
      className="grid gap-2 bg-muted/40 px-4 py-3 sm:grid-cols-2 lg:grid-cols-4"
      onKeyDown={(e) => e.key === 'Escape' && onDone()}
    >
      <Input
        type="date"
        defaultValue={row.date}
        aria-label="Date"
        onBlur={(e) => save('date', e.target.value, row.date)}
      />
      <Input
        defaultValue={row.description}
        aria-label="Description"
        className="lg:col-span-2"
        autoFocus
        onBlur={(e) => save('description', e.target.value, row.description)}
      />
      <Input
        type="number"
        inputMode="decimal"
        step="0.01"
        defaultValue={row.amount}
        aria-label="Amount"
        onBlur={(e) => save('amount', e.target.value, String(row.amount))}
      />
      <Combobox
        kind="category"
        value={id(row.category)}
        onChange={(v) => save('categoryId', v, id(row.category))}
        placeholder="Category"
      />
      <Combobox
        kind="counterparty"
        value={id(row.counterparty)}
        onChange={(v) => save('counterpartyId', v, id(row.counterparty))}
        placeholder="Counterparty"
      />
      <Combobox
        kind="bank"
        value={id(row.bank)}
        onChange={(v) => save('bankId', v, id(row.bank))}
        placeholder="Bank"
      />
      <Combobox
        kind="project"
        value={row.project ? String(row.project.id) : NONE}
        onChange={(v) =>
          save('projectId', v, row.project ? String(row.project.id) : NONE)
        }
        placeholder="Project"
        allowNone
        noneLabel="No project"
      />
      <Combobox
        kind="record"
        value={row.record ? String(row.record.id) : NONE}
        onChange={(v) =>
          save('recordId', v, row.record ? String(row.record.id) : NONE)
        }
        placeholder="Garage record"
        allowNone
        noneLabel="Not about a vehicle"
      />
      <div className="flex items-center gap-3 sm:col-span-2">
        <span className="text-sm text-muted-foreground">Coef.</span>
        <Slider
          min={0}
          max={1}
          step={0.05}
          value={[coef]}
          onValueChange={([v]) => setCoef(v)}
          onValueCommit={([v]) =>
            save('coefficient', String(v), String(row.coefficient))
          }
          aria-label="Coefficient"
          className="flex-1"
        />
        <span className="w-10 text-right text-sm tabular-nums">
          {coef.toFixed(2)}
        </span>
      </div>
      <div className="flex items-center justify-end gap-2 sm:col-span-2">
        {error && (
          <span className="mr-auto text-sm text-destructive">{error}</span>
        )}
        {saving && (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        )}
        <Button type="button" size="sm" variant="secondary" onClick={onDone}>
          <Check /> Done
        </Button>
      </div>
    </div>
  );
}

function Row({
  row,
  onChange,
  onDelete,
}: {
  row: ExpenseRow;
  onChange: (r: ExpenseRow) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (editing)
    return (
      <RowEditor
        row={row}
        onSaved={onChange}
        onDone={() => setEditing(false)}
      />
    );
  return (
    <div
      className="group flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40"
      onMouseLeave={() => setConfirm(false)}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{row.description}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {row.category && (
            <Badge variant="secondary">{row.category.name}</Badge>
          )}
          {row.project && (
            <Badge variant="outline" style={badgeStyle(row.project.color)}>
              {row.project.name}
            </Badge>
          )}
          {row.counterparty && (
            <span className="text-xs text-muted-foreground">
              {row.counterparty.name}
            </span>
          )}
          {row.bank && (
            <span className="text-xs text-muted-foreground">
              · {row.bank.name}
            </span>
          )}
          {row.record && (
            <Badge asChild variant="outline" className="max-w-full">
              <Link
                href={`/garage/${row.record.vehicleId}/records/${row.record.id}`}
                title={`${row.record.vehicle}: ${row.record.title}`}
              >
                <Car />
                <span className="truncate">
                  {row.record.vehicle}: {row.record.title}
                </span>
              </Link>
            </Badge>
          )}
        </div>
      </div>
      <div className="text-right whitespace-nowrap tabular-nums">
        {money(row.amount)}
        {row.coefficient !== 1 && (
          <div className="text-xs text-muted-foreground">
            ×{row.coefficient}
          </div>
        )}
      </div>
      {/* Desktop: actions appear on hover/focus. Touch screens (no hover): always visible. */}
      <div className="flex shrink-0 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Edit expense"
          title="Edit"
          onClick={() => setEditing(true)}
        >
          <Pencil />
        </Button>
        <Button
          variant={confirm ? 'destructive' : 'ghost'}
          size="icon"
          aria-label={confirm ? 'Confirm delete' : 'Delete expense'}
          title={confirm ? 'Click again to delete' : 'Delete'}
          disabled={busy}
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            setBusy(true);
            await deleteExpense(row.id);
            onDelete(row.id);
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
        </Button>
      </div>
    </div>
  );
}

// ---------- page ----------

/** Infinite expense list (day groups, inline edit). `url` may carry filters; `withAdd` shows the add form. */
export function ExpenseList({
  initial,
  url = '/api/expenses',
  withAdd = false,
  onChanged,
}: {
  initial: { rows: ExpenseRow[]; nextCursor: string | null };
  url?: string;
  withAdd?: boolean;
  /** e.g. refresh filtered totals after an edit/delete */
  onChanged?: () => void;
}) {
  const list = useInfiniteList(url, initial);
  const groups = groupByDay(list.rows, (r) => r.amount * r.coefficient);
  const changed =
    <A extends unknown[]>(fn: (...a: A) => void) =>
    (...a: A) => {
      fn(...a);
      onChanged?.();
    };
  return (
    <>
      {withAdd && <AddExpense onAdded={list.add} />}
      <Card className="gap-0 overflow-clip py-0">
        {groups.map((g) => (
          <section key={g.day}>
            <header className="sticky top-12 z-10 flex justify-between border-b bg-muted px-4 py-1.5 text-xs font-medium text-muted-foreground md:top-0">
              <span>{dayLabel(g.day)}</span>
              <span className="tabular-nums">{money(Math.round(g.total))}</span>
            </header>
            <div className="divide-y">
              {g.rows.map((r) => (
                <Row
                  key={r.id}
                  row={r}
                  onChange={changed(list.replace)}
                  onDelete={changed(list.remove)}
                />
              ))}
            </div>
          </section>
        ))}
        {!list.rows.length && !list.loading && (
          <p className="p-6 text-sm text-muted-foreground">No expenses yet.</p>
        )}
        <div
          ref={list.sentinel}
          className={cn(
            'flex justify-center p-4 text-sm text-muted-foreground',
            !list.hasMore && !list.loading && 'hidden',
          )}
        >
          {list.loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : list.hasMore ? (
            'Scroll for more'
          ) : null}
        </div>
      </Card>
    </>
  );
}

export function ExpensesClient({
  initial,
}: {
  initial: { rows: ExpenseRow[]; nextCursor: string | null };
}) {
  return <ExpenseList initial={initial} withAdd />;
}
