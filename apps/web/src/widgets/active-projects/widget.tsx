'use client';

import Link from 'next/link';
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
      <ul className="grid gap-3">
        {data?.projects.map((p) => (
          <li key={p.id}>
            <Link
              href={`/reports/projects/${p.id}`}
              className="grid gap-1 rounded-md hover:bg-muted/50"
            >
              <div className="flex items-center gap-2 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: p.color }}
                />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {p.name}
                </span>
                <span className="tabular-nums" title={rubFull(p.total)}>
                  {rubShort(p.total)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(p.total / max) * 100}%`,
                    background: p.color,
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{p.last ? `last: ${dayLabel(p.last)}` : ''}</span>
                {p.thisMonth > 0 && (
                  <span className="tabular-nums">
                    {rubShort(p.thisMonth)} this month
                  </span>
                )}
              </div>
            </Link>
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
