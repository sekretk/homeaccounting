import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import { Bike, Car, Check, ChevronLeft, Link2 } from 'lucide-react';
import {
  defaultVehicleIcon,
  svgDataUri,
} from '@homeaccounting/db/vehicle-icons';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { day, rub } from '@/lib/format';
import { computeStats, linkedTotals } from '@/lib/vehicle-stats';
import { completeIncident, updateVehicle } from '../actions';
import { IncidentForm } from '../incident-form';

export const dynamic = 'force-dynamic';

const money = (v: unknown) => (v == null ? '—' : rub(v));

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-xl tabular-nums">{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  );
}

export default async function VehiclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const id = Number((await params).id);
  const v = await prisma.vehicle.findUnique({
    where: { id },
    include: {
      incidents: {
        include: { counterparty: true },
        orderBy: [{ date: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }],
      },
    },
  });
  if (!v) notFound();
  const linked = await linkedTotals(v.incidents.map((i) => i.id));
  const s = computeStats(
    v,
    v.incidents.map((i) => ({
      ...i,
      linkedTotal: linked.get(i.id)?.total ?? 0,
    })),
  );
  const planned = v.incidents.filter((i) => i.status === 'planned');
  const open = v.incidents.filter((i) => i.status === 'open');
  const done = v.incidents.filter((i) => i.status === 'done');
  const maxYear = Math.max(1, ...s.byYear.map((y) => y.total));
  const Icon = v.kind === 'moto' ? Bike : Car;

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
        <Link href="/admin/vehicles">
          <ChevronLeft /> Vehicles
        </Link>
      </Button>
      <img
        src={svgDataUri(v.icon ?? defaultVehicleIcon(v.kind))}
        alt={`${v.name} illustration`}
        className="mb-2 h-24 w-40 object-contain"
      />
      <PageHeader
        title={v.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Icon className="size-4" /> {v.model}
            {v.vin && <span className="font-mono text-xs">VIN {v.vin}</span>}
            {v.archived && <Badge variant="outline">archived</Badge>}
          </span>
        }
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {(
              [
                ['VIN', v.vin, true],
                ['Model', v.model],
                ['Type', v.kind === 'moto' ? 'Motorcycle' : 'Car'],
                ['Color', v.color],
                ['Options', v.options],
                ['Purchased', v.purchaseDate ? day(v.purchaseDate) : null],
                [
                  'Purchase price',
                  v.purchasePrice != null ? rub(v.purchasePrice) : null,
                ],
                [
                  'Mileage at purchase',
                  v.purchaseMileage != null
                    ? `${v.purchaseMileage.toLocaleString('en-US')} km`
                    : null,
                ],
                [
                  'Current value',
                  v.currentPrice != null ? rub(v.currentPrice) : null,
                ],
                ['Notes', v.notes],
              ] as [string, string | null, boolean?][]
            ).map(([label, value, mono]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd
                  className={mono ? 'truncate font-mono' : 'truncate'}
                  title={value ?? undefined}
                >
                  {value ?? <span className="text-muted-foreground">—</span>}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            Edit below in “Vehicle details”.
          </p>
        </CardContent>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Service total"
          value={rub(s.serviceTotal)}
          hint={`${s.doneCount} records over ${s.months} months`}
        />
        <Stat label="Service per month" value={rub(s.servicePerMonth)} />
        <Stat
          label="Ownership per month"
          value={s.ownershipPerMonth != null ? rub(s.ownershipPerMonth) : '—'}
          hint={
            s.ownershipPerYear != null
              ? `${rub(s.ownershipPerYear)} per year · service + depreciation`
              : 'set purchase & current price'
          }
        />
        <Stat
          label="Depreciation"
          value={s.depreciation != null ? rub(s.depreciation) : '—'}
          hint={`${money(v.purchasePrice)} → ${money(v.currentPrice)}`}
        />
        <Stat
          label="Distance in log"
          value={s.km != null ? `${s.km.toLocaleString('en-US')} km` : '—'}
        />
        <Stat
          label="Service per km"
          value={
            s.servicePerKm != null ? `${s.servicePerKm.toFixed(2)} ₽` : '—'
          }
        />
        <Stat
          label="Linked expenses"
          value={rub(s.linkedTotal)}
          hint="household expenses linked to service records"
        />
        <Stat
          label="Not fixed / planned"
          value={`${s.openCount} / ${s.plannedCount}`}
        />
      </div>

      {s.byYear.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Service cost by year</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            {s.byYear.map((y) => (
              <div
                key={y.year}
                className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 text-sm"
              >
                <span className="tabular-nums text-muted-foreground">
                  {y.year}
                </span>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(y.total / maxYear) * 100}%` }}
                  />
                </div>
                <span className="tabular-nums">{rub(y.total)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {[
        { title: 'Not fixed', items: open, action: 'Fixed', when: 'noticed' },
        { title: 'Planned', items: planned, action: 'Done', when: 'due' },
      ]
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <Card key={g.title} className="mb-6">
            <CardHeader>
              <CardTitle>{g.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 p-0">
              {g.items.map((i) => {
                const l = linked.get(i.id);
                const info = [
                  i.date && `${g.when} ${day(i.date)}`,
                  i.counterparty?.name,
                  l && `${l.count} linked, ${rub(l.total)}`,
                ].filter(Boolean);
                return (
                  <div
                    key={i.id}
                    className="flex items-center gap-2 border-t px-4 py-2 first:border-t-0"
                  >
                    <Link
                      href={`/garage/${v.id}/records/${i.id}`}
                      className="min-w-0 flex-1 hover:underline"
                    >
                      {i.title}
                      {info.length > 0 && (
                        <span className="block text-xs text-muted-foreground">
                          {info.join(' · ')}
                        </span>
                      )}
                    </Link>
                    <form action={completeIncident}>
                      <input type="hidden" name="id" value={i.id} />
                      <SubmitButton
                        variant="outline"
                        className="h-10 md:h-8"
                        title={`${g.action} today (moves it to the service log)`}
                      >
                        <Check /> {g.action}
                      </SubmitButton>
                    </form>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}

      <Card className="mb-6 gap-0 py-0">
        <CardHeader className="py-4">
          <CardTitle>Service log</CardTitle>
        </CardHeader>
        {done.map((i) => {
          const l = linked.get(i.id);
          return (
            <Link
              key={i.id}
              href={`/garage/${v.id}/records/${i.id}`}
              className="grid grid-cols-[1fr_auto] gap-x-3 border-t px-4 py-2.5 hover:bg-muted/50"
            >
              <span className="truncate">{i.title}</span>
              <span className="text-right tabular-nums">{money(i.total)}</span>
              <span className="text-xs text-muted-foreground">
                {day(i.date)}
                {i.mileage ? ` · ${i.mileage.toLocaleString('en-US')} km` : ''}
                {i.counterparty ? ` · ${i.counterparty.name}` : ''}
              </span>
              <span className="text-right text-xs text-muted-foreground">
                {l && (
                  <span className="inline-flex items-center gap-1">
                    <Link2 className="size-3" /> {l.count}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
        {!done.length && (
          <p className="border-t p-4 text-sm text-muted-foreground">
            No service records yet.
          </p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>New service record, problem or plan</CardTitle>
          </CardHeader>
          <CardContent>
            <IncidentForm vehicleId={v.id} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Vehicle details</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={updateVehicle} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={v.id} />
              <div className="grid gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" defaultValue={v.name} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="model">Model</Label>
                <Input id="model" name="model" defaultValue={v.model ?? ''} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="vin">VIN</Label>
                <Input id="vin" name="vin" defaultValue={v.vin ?? ''} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="color">Color</Label>
                <Input id="color" name="color" defaultValue={v.color ?? ''} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="options">Options / equipment</Label>
                <Input
                  id="options"
                  name="options"
                  defaultValue={v.options ?? ''}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="purchaseMileage">Mileage at purchase, km</Label>
                <Input
                  id="purchaseMileage"
                  name="purchaseMileage"
                  type="number"
                  inputMode="numeric"
                  defaultValue={v.purchaseMileage ?? ''}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="purchaseDate">Purchase date</Label>
                <Input
                  id="purchaseDate"
                  name="purchaseDate"
                  type="date"
                  defaultValue={v.purchaseDate?.toISOString().slice(0, 10)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="purchasePrice">Purchase price, ₽</Label>
                <Input
                  id="purchasePrice"
                  name="purchasePrice"
                  type="number"
                  inputMode="decimal"
                  defaultValue={
                    v.purchasePrice == null ? '' : Number(v.purchasePrice)
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="currentPrice">Current value, ₽</Label>
                <Input
                  id="currentPrice"
                  name="currentPrice"
                  type="number"
                  inputMode="decimal"
                  defaultValue={
                    v.currentPrice == null ? '' : Number(v.currentPrice)
                  }
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="notes">Notes</Label>
                <Input id="notes" name="notes" defaultValue={v.notes ?? ''} />
              </div>
              <Label className="flex items-center gap-2 font-normal">
                <input
                  type="checkbox"
                  name="archived"
                  defaultChecked={v.archived}
                  className="size-4 accent-primary"
                />
                Archived (sold / not used)
              </Label>
              <SubmitButton variant="secondary">Save details</SubmitButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
