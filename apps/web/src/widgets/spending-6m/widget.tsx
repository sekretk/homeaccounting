'use client';

import { useState } from 'react';
import {
  rubFull,
  rubShort,
  useWidget,
  WidgetFrame,
} from '@/components/widget-frame';
import { monthLabel } from '@/lib/widgets/months';
import type { Spending6m } from './data';

/** 6 thin bars, current month last (partial, lighter). Values labeled — only 6 marks, so direct labels fit. */
export function Spending6mWidget() {
  const { data, error } = useWidget<Spending6m>('/api/widgets/spending-6m');
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...(data?.months.map((m) => m.total) ?? []));
  const avg = data
    ? data.months.slice(0, 5).reduce((s, m) => s + m.total, 0) / 5
    : 0;
  return (
    <WidgetFrame
      title="Spending, last 6 months"
      description={
        data
          ? `5-month average ${rubShort(avg)} · coefficient-adjusted`
          : undefined
      }
      loading={!data && !error}
      error={error}
    >
      <div className="flex h-36 items-end gap-2" role="list">
        {data?.months.map((m, i) => {
          const current = i === data.months.length - 1;
          return (
            <div
              key={m.month}
              role="listitem"
              aria-label={`${monthLabel(m.month, true)}: ${rubFull(m.total)}`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {hover === i ? rubFull(m.total) : rubShort(m.total)}
              </span>
              <div
                className="w-full max-w-10 rounded-t"
                style={{
                  height: `${Math.max(2, (m.total / max) * 100)}%`,
                  background: 'var(--series-1)',
                  opacity: current ? 0.55 : hover === i ? 1 : 0.85,
                }}
                title={current ? 'Current month (so far)' : undefined}
              />
              <span className="text-[10px] text-muted-foreground">
                {monthLabel(m.month)}
              </span>
            </div>
          );
        })}
      </div>
    </WidgetFrame>
  );
}
