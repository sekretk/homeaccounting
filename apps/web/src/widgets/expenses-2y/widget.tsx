'use client';

import { LineChart } from '@/components/charts/line-chart';
import { rubShort, useWidget, WidgetFrame } from '@/components/widget-frame';
import { monthLabel } from '@/lib/widgets/months';
import type { Expenses2y } from './data';

/** 3 series, one axis, fixed categorical slots 1–3 (validated in both modes). */
export function Expenses2yWidget() {
  const { data, error } = useWidget<Expenses2y>('/api/widgets/expenses-2y');
  return (
    <WidgetFrame
      title="Expenses by month, 2 years"
      description="incl. the current month"
      loading={!data && !error}
      error={error}
    >
      {data && (
        <LineChart
          labels={data.months.map((m) => monthLabel(m, true))}
          tickLabel={(l, i) =>
            i % 3 === 0 || i === data.months.length - 1 ? l : null
          }
          format={rubShort}
          series={[
            {
              name: 'All expenses',
              color: 'var(--series-1)',
              values: data.all,
            },
            {
              name: 'Without project',
              color: 'var(--series-2)',
              values: data.noProject,
            },
            {
              name: 'Without project × coef.',
              color: 'var(--series-3)',
              values: data.noProjectAdjusted,
            },
          ]}
        />
      )}
    </WidgetFrame>
  );
}
