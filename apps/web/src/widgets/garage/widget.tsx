'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rubFull, useWidget, WidgetFrame } from '@/components/widget-frame';
import type { GarageWidget as Data } from './data';

/** One vehicle at a time; arrows switch. Figures as in the spreadsheet report blocks. */
export function GarageWidget() {
  const { data, error } = useWidget<Data>('/api/widgets/garage');
  const [i, setI] = useState(0);
  const list = data?.vehicles ?? [];
  const v = list[i];
  const step = (d: number) => setI((x) => (x + d + list.length) % list.length);
  return (
    <WidgetFrame
      title="Garage"
      description={v ? `${i + 1} of ${list.length}` : undefined}
      loading={!data && !error}
      error={error}
      action={
        list.length > 1 && (
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous vehicle"
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next vehicle"
              onClick={() => step(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )
      }
    >
      {v ? (
        <Link href={`/garage/${v.id}`} className="grid gap-3 rounded-md">
          <div className="flex items-center gap-3">
            {/* stored SVG rendered as an image: scripts inside it can't run */}
            <img
              src={v.icon}
              alt={`${v.name} illustration`}
              className="h-16 w-28 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="truncate font-medium">{v.name}</div>
              <div className="truncate text-xs text-muted-foreground">
                {v.model}
              </div>
              {v.notFixed > 0 && (
                <div className="text-xs text-destructive">
                  {v.notFixed} not fixed
                </div>
              )}
              {v.todos > 0 && (
                <div className="text-xs text-muted-foreground">
                  {v.todos} planned
                </div>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md bg-muted/60 p-2">
              <dt className="text-[11px] text-muted-foreground">
                Maintenance / month
              </dt>
              <dd className="font-semibold tabular-nums">
                {rubFull(v.maintenancePerMonth)}
              </dd>
            </div>
            <div className="rounded-md bg-muted/60 p-2">
              <dt className="text-[11px] text-muted-foreground">
                Maintenance / km
              </dt>
              <dd className="font-semibold tabular-nums">
                {v.maintenancePerKm != null
                  ? `${v.maintenancePerKm.toFixed(2)} ₽`
                  : '—'}
              </dd>
            </div>
            <div className="rounded-md bg-muted/60 p-2">
              <dt className="text-[11px] text-muted-foreground">
                Mileage / month
              </dt>
              <dd className="font-semibold tabular-nums">
                {v.kmPerMonth != null
                  ? `${Math.round(v.kmPerMonth).toLocaleString('en-US')} km`
                  : '—'}
              </dd>
            </div>
          </dl>
        </Link>
      ) : (
        <p className="text-sm text-muted-foreground">No active vehicles.</p>
      )}
    </WidgetFrame>
  );
}
