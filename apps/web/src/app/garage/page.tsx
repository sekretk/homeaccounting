import Link from 'next/link';
import { prisma } from '@homeaccounting/db';
import { Bike, Car, ChevronRight, Plus } from 'lucide-react';
import {
  defaultVehicleIcon,
  svgDataUri,
} from '@homeaccounting/db/vehicle-icons';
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
        title="Garage"
        description="Service records, to-dos and cost of ownership"
        actions={
          archivedCount > 0 && (
            <Link
              className="text-sm text-muted-foreground underline"
              href={showArchived ? '/garage' : '/garage?show=all'}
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
          return (
            <Link key={v.id} href={`/garage/${v.id}`} className="group">
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <img
                      src={svgDataUri(v.icon ?? defaultVehicleIcon(v.kind))}
                      alt=""
                      className="h-9 w-16 shrink-0 object-contain"
                    />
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
                    <div className="text-muted-foreground">To do</div>
                    <div className="flex flex-wrap gap-1">
                      {s.openCount > 0 && (
                        <Badge variant="destructive">
                          {s.openCount} not fixed
                        </Badge>
                      )}
                      {s.plannedCount > 0 && (
                        <Badge variant="secondary">
                          {s.plannedCount} planned
                        </Badge>
                      )}
                      {!s.openCount && !s.plannedCount && (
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
        <p className="text-sm text-muted-foreground">
          No vehicles yet. Add one in Admin → Vehicles.
        </p>
      )}
    </>
  );
}
