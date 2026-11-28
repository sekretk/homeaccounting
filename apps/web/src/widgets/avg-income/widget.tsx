'use client';

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import {
  rubFull,
  rubShort,
  useWidget,
  WidgetFrame,
} from '@/components/widget-frame';
import type { AvgIncome } from './data';

/** Hero number: one value, so a stat tile, not a chart. */
export function AvgIncomeWidget() {
  const { data, error } = useWidget<AvgIncome>('/api/widgets/avg-income');
  const delta =
    data && data.previous12
      ? ((data.average12 - data.previous12) / data.previous12) * 100
      : null;
  return (
    <WidgetFrame
      title="Average monthly income"
      description="last 12 full months"
      loading={!data && !error}
      error={error}
    >
      {data && (
        <div className="grid gap-2">
          <div
            className="text-3xl font-semibold tabular-nums"
            title={rubFull(data.average12)}
          >
            {rubShort(data.average12)}
          </div>
          {delta != null && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              {delta >= 0 ? (
                <ArrowUpRight className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ArrowDownRight className="size-4 text-rose-600 dark:text-rose-400" />
              )}
              <span className="tabular-nums">
                {Math.abs(delta).toFixed(0)}%
              </span>{' '}
              vs the 12 months before ({rubShort(data.previous12)})
            </div>
          )}
          <div className="text-sm text-muted-foreground">
            This month so far:{' '}
            <span className="tabular-nums text-foreground">
              {rubShort(data.thisMonth)}
            </span>
          </div>
        </div>
      )}
    </WidgetFrame>
  );
}
