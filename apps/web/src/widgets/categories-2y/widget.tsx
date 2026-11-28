'use client';

import { StackedArea } from '@/components/charts/stacked-area';
import { rubShort, useWidget, WidgetFrame } from '@/components/widget-frame';
import { monthLabel } from '@/lib/widgets/months';
import type { Categories2y } from './data';

/** Stacked area: categories covering ~90% (max 7, fixed palette order, biggest at the bottom) + "Other". */
export function Categories2yWidget() {
  const { data, error } = useWidget<Categories2y>('/api/widgets/categories-2y');
  return (
    <WidgetFrame
      title="Spending by category, 2 years"
      description="up to the previous month · coefficient-adjusted · ~90% by named categories, the rest as Other"
      loading={!data && !error}
      error={error}
    >
      {data && (
        <StackedArea
          labels={data.months.map((m) => monthLabel(m, true))}
          tickLabel={(l, i) =>
            i % 3 === 0 || i === data.months.length - 1 ? l : null
          }
          format={rubShort}
          series={data.series.map((s, i) => ({
            name: s.name,
            values: s.values,
            color: s.other ? 'var(--series-other)' : `var(--series-${i + 1})`,
          }))}
        />
      )}
    </WidgetFrame>
  );
}
