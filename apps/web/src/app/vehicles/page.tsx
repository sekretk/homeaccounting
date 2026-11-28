import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { Bike, Car, ChevronRight, Plus } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { day, rub } from '@/lib/format';
import { computeStats, linkedTotals } from '@/lib/vehicle-stats';
import { createVehicle } from './actions';

export const dynamic = 'force-dynamic';

export default async function VehiclesPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  await requireUser();
  const showArchived = (await searchParams).show === 'all';
  const vehicles = await prisma.vehicle.findMany({
    where: showArchived ? {} : { archived: false },
    include: { incidents: true },
    orderBy: [{ archived: 'asc' }, { name: 'asc' }],
  });
  const linked = await linkedTotals(
    vehicles.flatMap((v) => v.incidents.map((i) => i.id)),
  );
  const archivedCount = await prisma.vehicle.count({
    where: { archived: true },
  });

  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Service history, planned work and cost of ownership"
        actions={
          archivedCount > 0 && (
            <Link
              className="text-sm text-muted-foreground underline"
              href={showArchived ? '/vehicles' : '/vehicles?show=all'}
            >
              {showArchived
                ? 'Hide archived'
                : `Show archived (${archivedCount})`}
            </Link>
          )
        }
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {vehicles.map((v) => {
          const s = computeStats(
            v,
            v.incidents.map((i) => ({
              ...i,
              linkedTotal: linked.get(i.id)?.total ?? 0,
            })),
          );
          const Icon = v.kind === 'moto' ? Bike : Car;
          return (
            <Link key={v.id} href={`/vehicles/${v.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon className="size-5 text-muted-foreground" />
                    {v.name}
                    {v.archived && <Badge variant="outline">archived</Badge>}
                    <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                  </CardTitle>
                  <CardDescription>{v.model}</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-muted-foreground">Service total</div>
                    <div className="font-medium tabular-nums">
                      {rub(s.serviceTotal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Per month</div>
                    <div className="font-medium tabular-nums">
                      {rub(s.servicePerMonth)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Last service</div>
                    <div className="tabular-nums">{day(s.last)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Planned</div>
                    <div>
                      {s.plannedCount ? (
                        <Badge variant="secondary">{s.plannedCount} open</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
      {!vehicles.length && (
        <p className="text-sm text-muted-foreground">No vehicles yet.</p>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="size-4" /> Add vehicle
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createVehicle}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="v-name">Name</Label>
              <Input id="v-name" name="name" required />
            </div>
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <NativeSelect name="kind" aria-label="Type">
                <option value="car">Car</option>
                <option value="moto">Motorcycle</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-model">Model</Label>
              <Input id="v-model" name="model" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-price">Purchase price, ₽</Label>
              <Input
                id="v-price"
                name="purchasePrice"
                type="number"
                inputMode="decimal"
              />
            </div>
            <div className="flex items-end">
              <SubmitButton className="w-full">Add</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
