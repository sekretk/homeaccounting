'use client';

import { useState } from 'react';
import { DataTable, Legend, Tooltip, niceTicks, useWidth } from './chart-utils';

export type LineSeries = { name: string; color: string; values: number[] };

const PAD = { top: 12, right: 92, bottom: 24, left: 44 };

/**
 * Multi-series line chart (one y-axis), months on x. 2px lines, hairline grid, crosshair tooltip,
 * legend + direct end labels (palette contrast relief), table view.
 */
export function LineChart({
  labels,
  tickLabel,
  series,
  format,
  height = 220,
}: {
  labels: string[];
  tickLabel: (label: string, i: number) => string | null;
  series: LineSeries[];
  format: (n: number) => string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(1, ...series.flatMap((s) => s.values)));
  const top = ticks[ticks.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right);
  const h = height - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (labels.length > 1 ? (i / (labels.length - 1)) * w : w / 2);
  const y = (v: number) => PAD.top + h - (v / top) * h;
  const last = labels.length - 1;

  // direct end labels, nudged apart so they never collide
  const ends = series
    .map((s) => ({ s, y: y(s.values[last] ?? 0) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++)
    if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;

  return (
    <div>
      <Legend items={series} />
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Line chart: ${series.map((s) => s.name).join(', ')}`}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const i = Math.round(
                ((e.clientX - r.left - PAD.left) / (w || 1)) * last,
              );
              setHover(Math.max(0, Math.min(last, i)));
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
            {series.map((s) => (
              <polyline
                key={s.name}
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            ))}
            {ends.map(({ s, y: ly }) => (
              <text
                key={s.name}
                x={x(last) + 8}
                y={ly + 3}
                fontSize="10"
                fill="currentColor"
              >
                {format(s.values[last] ?? 0)}
              </text>
            ))}
            {hover != null && (
              <g>
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={PAD.top}
                  y2={PAD.top + h}
                  stroke="var(--chart-axis)"
                />
                {series.map((s) => (
                  <circle
                    key={s.name}
                    cx={x(hover)}
                    cy={y(s.values[hover] ?? 0)}
                    r={4}
                    fill={s.color}
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </svg>
        )}
        {hover != null && (
          <Tooltip x={x(hover)} width={width}>
            <div className="mb-1 font-medium">{labels[hover]}</div>
            {series.map((s) => (
              <div
                key={s.name}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.name}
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
        head={['Month', ...series.map((s) => s.name)]}
        rows={labels.map((l, i) => [
          l,
          ...series.map((s) => format(s.values[i] ?? 0)),
        ])}
      />
    </div>
  );
}
