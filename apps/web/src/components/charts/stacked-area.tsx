'use client';

import { useState } from 'react';
import {
  DataTable,
  Legend,
  Tooltip,
  monotonePath,
  niceTicks,
  useWidth,
} from './chart-utils';

export type StackSeries = { name: string; color: string; values: number[] };

const PAD = { top: 12, right: 12, bottom: 24, left: 44 };

/**
 * Stacked area chart, smoothly interpolated between months. `series` is bottom → top (biggest first,
 * the "Other" remainder last). Top edge = monthly total. Hover shows the month's breakdown.
 */
export function StackedArea({
  labels,
  tickLabel,
  series,
  format,
  height = 260,
}: {
  labels: string[];
  tickLabel: (label: string, i: number) => string | null;
  series: StackSeries[];
  format: (n: number) => string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = labels.length;
  const totals = labels.map((_, i) =>
    series.reduce((s, x) => s + (x.values[i] ?? 0), 0),
  );
  const ticks = niceTicks(Math.max(1, ...totals));
  const top = ticks[ticks.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right);
  const h = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * w : w / 2);
  const y = (v: number) => PAD.top + h - (v / top) * h;

  // cumulative baselines
  const lower: number[][] = [];
  const upper: number[][] = [];
  const acc = new Array(n).fill(0);
  for (const s of series) {
    lower.push([...acc]);
    s.values.forEach((v, i) => (acc[i] += v ?? 0));
    upper.push([...acc]);
  }

  return (
    <div>
      <Legend items={series} />
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Stacked area chart of ${series.length} categories`}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const i = Math.round(
                ((e.clientX - r.left - PAD.left) / (w || 1)) * (n - 1),
              );
              setHover(Math.max(0, Math.min(n - 1, i)));
            }}
            onPointerLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + w}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--chart-grid)"
                />
                <text
                  x={PAD.left - 6}
                  y={y(t) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--chart-ink-2)"
                >
                  {format(t)}
                </text>
              </g>
            ))}
            {series.map((s, k) => {
              const up = upper[k].map(
                (v, i) => [x(i), y(v)] as [number, number],
              );
              const lo = lower[k]
                .map((v, i) => [x(i), y(v)] as [number, number])
                .reverse();
              const back = monotonePath(lo).replace(/^M/, 'L');
              return (
                <path
                  key={s.name}
                  d={`${monotonePath(up)} ${back} Z`}
                  fill={s.color}
                  fillOpacity={0.85}
                  stroke="var(--card)"
                  strokeWidth={1.5}
                />
              );
            })}
            <line
              x1={PAD.left}
              x2={PAD.left + w}
              y1={y(0)}
              y2={y(0)}
              stroke="var(--chart-axis)"
            />
            {labels.map((l, i) => {
              const t = tickLabel(l, i);
              return t ? (
                <text
                  key={l}
                  x={x(i)}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--chart-ink-2)"
                >
                  {t}
                </text>
              ) : null;
            })}
            {hover != null && (
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={PAD.top + h}
                stroke="currentColor"
                strokeOpacity={0.5}
              />
            )}
          </svg>
        )}
        {hover != null && (
          <Tooltip x={x(hover)} width={width}>
            <div className="mb-1 flex justify-between gap-4 font-medium">
              <span>{labels[hover]}</span>
              <span className="tabular-nums">{format(totals[hover])}</span>
            </div>
            {/* biggest first, the remainder last — same order as the stack */}
            {series.map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-2 shrink-0 rounded-sm"
                    style={{ background: s.color }}
                  />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="tabular-nums">
                  {format(s.values[hover] ?? 0)}
                </span>
              </div>
            ))}
          </Tooltip>
        )}
      </div>
      <DataTable
        head={['Month', 'Total', ...series.map((s) => s.name)]}
        rows={labels.map((l, i) => [
          l,
          format(totals[i]),
          ...series.map((s) => format(s.values[i] ?? 0)),
        ])}
      />
    </div>
  );
}
