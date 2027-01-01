import { SubmitButton } from '@/components/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { ComboboxField } from '@/components/combobox-field';
import { saveIncident } from './actions';

type Incident = {
  id: number;
  status: string;
  date: Date | null;
  mileage: number | null;
  title: string;
  partsCost: unknown;
  laborCost: unknown;
  total: unknown;
  counterpartyId: number | null;
  comment: string | null;
};

const v = (x: unknown) => (x == null ? '' : String(Number(x)));

/** Create (no incident) or edit an incident. Mobile first: one column, two on wider screens. */
export function IncidentForm({
  vehicleId,
  incident,
}: {
  vehicleId: number;
  incident?: Incident;
}) {
  const i = incident;
  const f = (name: string) => `${i?.id ?? 'new'}-${name}`;
  return (
    <form action={saveIncident} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      {i && <input type="hidden" name="id" value={i.id} />}
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={f('title')}>What happened / what to do</Label>
        <Input
          id={f('title')}
          name="title"
          defaultValue={i?.title}
          placeholder="Oil change, brake pads, noise in front…"
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label>Status</Label>
        <NativeSelect
          name="status"
          defaultValue={i?.status ?? 'done'}
          aria-label="Status"
        >
          <option value="done">Done / fixed</option>
          <option value="open">Not fixed (problem)</option>
          <option value="planned">Planned service</option>
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('date')}>Date (done, noticed or due)</Label>
        <Input
          id={f('date')}
          name="date"
          type="date"
          defaultValue={i?.date?.toISOString().slice(0, 10)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('mileage')}>Mileage, km</Label>
        <Input
          id={f('mileage')}
          name="mileage"
          type="number"
          inputMode="numeric"
          defaultValue={i?.mileage ?? ''}
        />
      </div>
      <div className="grid gap-1.5">
        <Label>Where / who</Label>
        <ComboboxField
          name="counterpartyId"
          kind="counterparty"
          defaultValue={i?.counterpartyId ? String(i.counterpartyId) : ''}
          placeholder="Counterparty"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('partsCost')}>Parts, ₽</Label>
        <Input
          id={f('partsCost')}
          name="partsCost"
          type="number"
          step="0.01"
          inputMode="decimal"
          defaultValue={v(i?.partsCost)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('laborCost')}>Labour, ₽</Label>
        <Input
          id={f('laborCost')}
          name="laborCost"
          type="number"
          step="0.01"
          inputMode="decimal"
          defaultValue={v(i?.laborCost)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('total')}>Total, ₽ (empty = parts + labour)</Label>
        <Input
          id={f('total')}
          name="total"
          type="number"
          step="0.01"
          inputMode="decimal"
          defaultValue={v(i?.total)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={f('comment')}>Comment</Label>
        <Input
          id={f('comment')}
          name="comment"
          defaultValue={i?.comment ?? ''}
        />
      </div>
      <div className="sm:col-span-2">
        <SubmitButton className="w-full sm:w-auto">
          {i ? 'Save' : 'Add'}
        </SubmitButton>
      </div>
    </form>
  );
}
