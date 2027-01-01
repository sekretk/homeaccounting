'use client';

import { useState, useTransition } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Combobox } from '@/components/combobox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { groupByDay, useInfiniteList } from '@/hooks/use-infinite-list';
import { refreshSuggestions } from '@/hooks/use-suggest';
import { badgeStyle } from '@/lib/colors';
import { dayLabel, localDay, shiftDay } from '@/lib/dates';
import {
  CURRENCIES,
  CURRENCY_SIGN,
  type Currency,
  type IncomeRow,
} from '@/lib/incomes/types';
import { cn } from '@/lib/utils';
import { createIncome, deleteIncome, updateIncomeField } from './actions';
import type { IncomeInput } from '@/lib/incomes/input';

const fmt = (n: number | null, digits = 2) =>
  n == null
    ? '—'
    : n.toLocaleString('en-US', { maximumFractionDigits: digits });
const rub = (n: number | null) => `${fmt(n, 0)} ₽`;
const inCurrency = (r: { amount: number | null; currency: Currency }) =>
  `${fmt(r.amount)} ${CURRENCY_SIGN[r.currency]}`;

function CurrencySwitch({
  value,
  onChange,
}: {
  value: string;
  onChange: (c: Currency) => void;
}) {
  return (
    <div
      className="inline-flex rounded-lg bg-muted p-1"
      role="radiogroup"
      aria-label="Currency"
    >
      {CURRENCIES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => onChange(c)}
          className={cn(
            'min-w-12 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
            value === c
              ? 'bg-background shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {CURRENCY_SIGN[c]}
        </button>
      ))}
    </div>
  );
}

const EMPTY = (date: string): IncomeInput => ({
  date,
  description: '',
  sourceId: '',
  currency: 'RUB',
  amount: '',
  rate: '',
  taxRate: '',
  comment: '',
});

function AddIncome({ onAdded }: { onAdded: (r: IncomeRow) => void }) {
  const [form, setForm] = useState<IncomeInput>(() => EMPTY(localDay()));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof IncomeInput) => (v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const today = localDay();
  const foreign = form.currency !== 'RUB';
  const preview =
    foreign && Number(form.amount) > 0 && Number(form.rate) > 0
      ? Number(form.amount) * Number(form.rate)
      : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await createIncome(form);
      if (!r.ok) return setError(r.error);
      onAdded(r.row);
      refreshSuggestions();
      setError(null);
      setForm((f) => ({
        ...EMPTY(f.date),
        currency: f.currency,
        rate: f.rate,
        taxRate: f.taxRate,
        sourceId: f.sourceId,
      }));
    });
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Add income</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={submit}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          noValidate
        >
          <div className="grid gap-1.5">
            <Label htmlFor="inc-date">Date</Label>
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
                id="inc-date"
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
            <Label htmlFor="inc-desc">Description</Label>
            <Input
              id="inc-desc"
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
              placeholder="Salary, cashback…"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Source</Label>
            <Combobox
              kind="source"
              value={form.sourceId}
              onChange={set('sourceId')}
              placeholder="Choose source"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Currency</Label>
            <CurrencySwitch value={form.currency} onChange={set('currency')} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="inc-amount">
              Amount, {CURRENCY_SIGN[form.currency as Currency]}
            </Label>
            <Input
              id="inc-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => set('amount')(e.target.value)}
              placeholder="0"
            />
          </div>
          {foreign && (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="inc-rate">Rate, ₽ per 1 {form.currency}</Label>
                <Input
                  id="inc-rate"
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  min="0"
                  value={form.rate}
                  onChange={(e) => set('rate')(e.target.value)}
                />
                {preview != null && (
                  <span className="text-xs text-muted-foreground">
                    = {rub(preview)}
                  </span>
                )}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="inc-tax">Tax, %</Label>
                <Input
                  id="inc-tax"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  max="100"
                  value={form.taxRate}
                  onChange={(e) => set('taxRate')(e.target.value)}
                  placeholder="0"
                />
              </div>
            </>
          )}
          <div
            className={cn(
              'grid gap-1.5',
              foreign ? 'sm:col-span-2 lg:col-span-1' : 'sm:col-span-2',
            )}
          >
            <Label htmlFor="inc-comment">Comment (optional)</Label>
            <Input
              id="inc-comment"
              value={form.comment}
              onChange={(e) => set('comment')(e.target.value)}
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
              {pending && <Loader2 className="animate-spin" />} Add income
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function IncomeEditor({
  row,
  onSaved,
  onDone,
}: {
  row: IncomeRow;
  onSaved: (r: IncomeRow) => void;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (
    field: keyof IncomeInput,
    value: string,
    current: string,
  ) => {
    if (value === current) return;
    setSaving(true);
    const r = await updateIncomeField(row.id, field, value);
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setError(null);
    onSaved(r.row);
  };
  const s = (v: number | null) => (v == null ? '' : String(v));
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
        autoFocus
        className="lg:col-span-2"
        onBlur={(e) => save('description', e.target.value, row.description)}
      />
      <Combobox
        kind="source"
        value={row.source ? String(row.source.id) : ''}
        onChange={(v) =>
          save('sourceId', v, row.source ? String(row.source.id) : '')
        }
        placeholder="Source"
      />
      <CurrencySwitch
        value={row.currency}
        onChange={(c) => save('currency', c, row.currency)}
      />
      <Input
        type="number"
        inputMode="decimal"
        step="0.01"
        defaultValue={s(row.amount)}
        aria-label="Amount"
        onBlur={(e) => save('amount', e.target.value, s(row.amount))}
      />
      {row.currency !== 'RUB' && (
        <>
          <Input
            type="number"
            inputMode="decimal"
            step="0.0001"
            defaultValue={s(row.rate)}
            aria-label="Rate"
            placeholder="Rate ₽"
            onBlur={(e) => save('rate', e.target.value, s(row.rate))}
          />
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            defaultValue={s(row.taxRate)}
            aria-label="Tax %"
            placeholder="Tax %"
            onBlur={(e) => save('taxRate', e.target.value, s(row.taxRate))}
          />
        </>
      )}
      <Input
        defaultValue={row.comment ?? ''}
        aria-label="Comment"
        placeholder="Comment"
        className="sm:col-span-2"
        onBlur={(e) => save('comment', e.target.value, row.comment ?? '')}
      />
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

function IncomeItem({
  row,
  onChange,
  onDelete,
}: {
  row: IncomeRow;
  onChange: (r: IncomeRow) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (editing)
    return (
      <IncomeEditor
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
          {row.source && (
            <Badge variant="outline" style={badgeStyle(row.source.color)}>
              {row.source.name}
            </Badge>
          )}
          {row.currency !== 'RUB' && (
            <span className="text-xs text-muted-foreground">
              {inCurrency(row)} × {fmt(row.rate, 4)}
              {row.taxRate != null && ` · tax ${fmt(row.taxRate)}%`}
            </span>
          )}
          {row.comment && (
            <span className="truncate text-xs text-muted-foreground">
              · {row.comment}
            </span>
          )}
        </div>
      </div>
      <div className="text-right whitespace-nowrap tabular-nums">
        {rub(row.amountRub)}
      </div>
      <div className="flex shrink-0 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Edit income"
          title="Edit"
          onClick={() => setEditing(true)}
        >
          <Pencil />
        </Button>
        <Button
          variant={confirm ? 'destructive' : 'ghost'}
          size="icon"
          aria-label={confirm ? 'Confirm delete' : 'Delete income'}
          title={confirm ? 'Click again to delete' : 'Delete'}
          disabled={busy}
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            setBusy(true);
            await deleteIncome(row.id);
            onDelete(row.id);
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
        </Button>
      </div>
    </div>
  );
}

export function IncomesClient({
  initial,
}: {
  initial: { rows: IncomeRow[]; nextCursor: string | null };
}) {
  const list = useInfiniteList('/api/incomes', initial);
  const groups = groupByDay(list.rows, (r) => r.amountRub ?? 0);
  return (
    <>
      <AddIncome onAdded={list.add} />
      <Card className="gap-0 overflow-clip py-0">
        {groups.map((g) => (
          <section key={g.day}>
            <header className="sticky top-12 z-10 flex justify-between border-b bg-muted px-4 py-1.5 text-xs font-medium text-muted-foreground md:top-0">
              <span>{dayLabel(g.day)}</span>
              <span className="tabular-nums">{rub(g.total)}</span>
            </header>
            <div className="divide-y">
              {g.rows.map((r) => (
                <IncomeItem
                  key={r.id}
                  row={r}
                  onChange={list.replace}
                  onDelete={list.remove}
                />
              ))}
            </div>
          </section>
        ))}
        {!list.rows.length && !list.loading && (
          <p className="p-6 text-sm text-muted-foreground">No incomes yet.</p>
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
