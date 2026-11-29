'use client';

import { BarRow } from '@/components/bar-row';
import {
  rubFull,
  rubShort,
  useWidget,
  WidgetFrame,
} from '@/components/widget-frame';
import type { TopCategories } from './data';

export function TopCategoriesWidget() {
  const { data, error } = useWidget<TopCategories>(
    '/api/widgets/top-categories',
  );
  const max = Math.max(1, ...(data?.categories.map((c) => c.total) ?? []));
  return (
    <WidgetFrame
      title="Most active categories"
      description={`Most expenses in the last ${data?.months ?? 3} months · spend × coefficient`}
      loading={!data && !error}
      error={error}
    >
      <ul className="grid gap-1.5">
        {data?.categories.map((c) => (
          <li key={c.id}>
            <BarRow
              href={`/reports/expenses?category=${c.id}`}
              name={c.name}
              color="var(--series-1)"
              value={c.total}
              max={max}
              amount={`${c.count}× · ${rubShort(c.total)}`}
              title={rubFull(c.total)}
            />
          </li>
        ))}
        {data && !data.categories.length && (
          <li className="text-sm text-muted-foreground">
            No expenses in this period.
          </li>
        )}
      </ul>
    </WidgetFrame>
  );
}
