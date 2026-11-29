'use client';

import { BarRow } from '@/components/bar-row';
import {
  rubFull,
  rubShort,
  useWidget,
  WidgetFrame,
} from '@/components/widget-frame';
import { dayLabel } from '@/lib/dates';
import type { ActiveProjects } from './data';

export function ActiveProjectsWidget() {
  const { data, error } = useWidget<ActiveProjects>(
    '/api/widgets/active-projects',
  );
  const max = Math.max(1, ...(data?.projects.map((p) => p.total) ?? []));
  return (
    <WidgetFrame
      title="Most active projects"
      description="Latest activity first · totals incl. sub-projects"
      loading={!data && !error}
      error={error}
    >
      <ul className="grid gap-1.5">
        {data?.projects.map((p) => (
          <li key={p.id}>
            <BarRow
              href={`/reports/projects/${p.id}`}
              name={p.name}
              color={p.color}
              value={p.total}
              max={max}
              amount={rubShort(p.total)}
              title={[
                rubFull(p.total),
                p.last && `last: ${dayLabel(p.last)}`,
                p.thisMonth > 0 && `${rubShort(p.thisMonth)} this month`,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          </li>
        ))}
        {data && !data.projects.length && (
          <li className="text-sm text-muted-foreground">
            No active projects with spending.
          </li>
        )}
      </ul>
    </WidgetFrame>
  );
}
