import Link from 'next/link';

/**
 * One-line ranked bar: the colored fill is proportional to `value / max`, the label and amount sit
 * inside the bar (no extra lines). Fill is translucent so text keeps contrast in light and dark.
 */
export function BarRow({
  href,
  name,
  color,
  value,
  max,
  amount,
  title,
}: {
  href?: string;
  name: string;
  color: string;
  value: number;
  max: number;
  amount: string;
  title?: string;
}) {
  const body = (
    <div
      className="relative flex h-9 items-center gap-2 overflow-hidden rounded-md bg-muted/60 px-3 text-sm"
      title={title}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-md"
        style={{
          width: `${Math.max(2, (value / Math.max(1, max)) * 100)}%`,
          background: color,
          opacity: 0.45,
        }}
      />
      <span
        className="relative size-2.5 shrink-0 rounded-full"
        style={{ background: color }}
      />
      <span className="relative min-w-0 flex-1 truncate font-medium">
        {name}
      </span>
      <span className="relative tabular-nums">{amount}</span>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-md hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}
