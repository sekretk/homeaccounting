'use client';

import { useActionState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addToMonth, saveSettings, updateNow, type FormState } from './actions';

function Result({ state }: { state: FormState }) {
  return (
    <p
      role="status"
      className={
        state.error
          ? 'text-sm text-destructive'
          : 'text-sm text-muted-foreground'
      }
    >
      {state.error ?? state.ok}
    </p>
  );
}

export function UpdateNow() {
  const [state, action] = useActionState<FormState>(updateNow, {});
  return (
    <form action={action} className="flex items-center gap-3">
      <SubmitButton variant="outline" className="h-10 md:h-8">
        <RefreshCw /> Update now
      </SubmitButton>
      {/* an error is shown on the page itself */}
      {state.ok && <Result state={state} />}
    </form>
  );
}

export function AddForm({ month }: { month: string }) {
  const [state, action] = useActionState<FormState, FormData>(addToMonth, {});
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="inv-month">Month</Label>
        <Input
          id="inv-month"
          name="month"
          type="month"
          defaultValue={state.values?.month ?? month}
          max={month}
          className="h-10 dark:[color-scheme:dark] md:h-8"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="inv-input">Paid in, ₽</Label>
          <Input
            id="inv-input"
            name="input"
            defaultValue={state.values?.input}
            inputMode="decimal"
            autoComplete="off"
            className="h-10 md:h-8"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="inv-dividends">Dividends, ₽</Label>
          <Input
            id="inv-dividends"
            name="dividends"
            defaultValue={state.values?.dividends}
            inputMode="decimal"
            autoComplete="off"
            className="h-10 md:h-8"
          />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="inv-note">Note (optional)</Label>
        <Input
          id="inv-note"
          name="note"
          defaultValue={state.values?.note}
          maxLength={500}
          className="h-10 md:h-8"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Amounts are added to what the month already has. To correct a mistake,
        add an amount with a minus.
      </p>
      <Result state={state} />
      <SubmitButton className="h-10 md:h-8">Add</SubmitButton>
    </form>
  );
}

export function SettingsForm({
  mortgageRate,
  taxRefunds,
}: {
  mortgageRate: string;
  taxRefunds: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveSettings, {});
  return (
    <form action={action} className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="inv-rate">Mortgage rate, %</Label>
          <Input
            key={mortgageRate}
            id="inv-rate"
            name="mortgageRate"
            inputMode="decimal"
            defaultValue={state.values?.mortgageRate ?? mortgageRate}
            className="h-10 md:h-8"
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="inv-refunds">Tax refunds, ₽</Label>
          <Input
            key={taxRefunds}
            id="inv-refunds"
            name="taxRefunds"
            inputMode="decimal"
            defaultValue={state.values?.taxRefunds ?? taxRefunds}
            className="h-10 md:h-8"
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Tax refunds are the total received so far. The rate applies to all
        months; recorded history does not change.
      </p>
      <Result state={state} />
      <SubmitButton variant="outline" className="h-10 md:h-8">
        Save
      </SubmitButton>
    </form>
  );
}
