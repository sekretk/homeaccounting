'use client';

import { useState } from 'react';
import { DataTable, Legend, Tooltip, useWidth } from './chart-utils';

export type TimeSeries = {
  name: string;
  color: string;
  values: number[];
  /** holds its value until the next point (e.g. a cumulative sum) */
  step?: boolean;
};

const PAD = { top: 12, right: 52, bottom: 24, left: 48 };

/** "Nice" ticks covering min…max, which may be negative. */
function rangeTicks(min: number, max: number, count = 4) {
  const raw = (max - min || Math.abs(max) || 1) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const from = Math.floor(min / step);
  const to = Math.max(from + 1, Math.ceil(max / step));
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
}

/** Starts of months between two times, thinned to fit. */
function monthTicks(from: number, to: number, max: number) {
  const d = new Date(from);
  const all: number[] = [];
  for (let i = 1; ; i++) {
    const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1);
    if (t > to) break;
    all.push(t);
  }
  const every = Math.max(1, Math.ceil(all.length / Math.max(1, max)));
  return all.filter((_, i) => i % every === 0);
}

const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2,
});
const monthFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});

/** Line chart over irregular points in time; values may be negative. All series share `times`. */
export function TimeChart({
  times,
  labels,
  series,
  format,
  zero = false,
  height = 220,
}: {
  /** ms since epoch, ascending */
  times: number[];
  labels: string[];
  series: TimeSeries[];
  format: (n: number) => string;
  /** always include zero and mark it */
  zero?: boolean;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values).concat(zero ? [0] : []);
  const ticks = rangeTicks(Math.min(...all), Math.max(...all));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right);
  const h = height - PAD.top - PAD.bottom;
  const last = times.length - 1;
  const span = times[last] - times[0] || 1;
  const tx = (t: number) => PAD.left + ((t - times[0]) / span) * w;
  const x = (i: number) => tx(times[i]);
  const y = (v: number) => PAD.top + ((hi - v) / (hi - lo)) * h;
  const path = (s: TimeSeries) =>
    s.values
      .map((v, i) =>
        i === 0
          ? `M${x(i)},${y(v)}`
          : s.step
            ? `H${x(i)}V${y(v)}`
            : `L${x(i)},${y(v)}`,
      )
      .join('');

  const ends = series
    .map((s) => ({ s, y: y(s.values[last]) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++)
    if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;

  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i <= last; i++)
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  };

  return (
    <div>
      {series.length > 1 && <Legend items={series} />}
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Line chart: ${series.map((s) => s.name).join(', ')}`}
            className="touch-pan-y"
            onPointerDown={point}
            onPointerMove={point}
            onPointerLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + w}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? 'var(--chart-axis)' : 'var(--chart-grid)'}
                />
                <text
                  x={PAD.left - 6}
                  y={y(t) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--chart-ink-2)"
                >
                  {compact.format(t)}
                </text>
              </g>
            ))}
            {monthTicks(times[0], times[last], Math.floor(w / 56)).map((t) => (
              <text
                key={t}
                x={tx(t)}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fill="var(--chart-ink-2)"
              >
                {monthFmt.format(t)}
              </text>
            ))}
            {series.map((s) => (
              <path
                key={s.name}
                d={path(s)}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            ))}
            {ends.map(({ s, y: ly }) => (
              <text
                key={s.name}
                x={PAD.left + w + 6}
                y={ly + 3}
                fontSize="10"
                fill="currentColor"
              >
                {compact.format(s.values[last])}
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
                    cy={y(s.values[hover])}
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
                <span className="tabular-nums">{format(s.values[hover])}</span>
              </div>
            ))}
          </Tooltip>
        )}
      </div>
      <DataTable
        head={['Date', ...series.map((s) => s.name)]}
        rows={labels
          .map((l, i) => [l, ...series.map((s) => format(s.values[i]))])
          .reverse()}
      />
    </div>
  );
}
