'use client';

import { useState, useTransition } from 'react';
import { shuffleColor } from '@/app/admin/actions';
import { cn } from '@/lib/utils';

/** Color dot; click switches to another random palette color (no color picker). */
export function ColorSwatch({
  kind,
  id,
  color,
  size = 'md',
}: {
  kind: 'projects' | 'sources';
  id: number;
  color: string;
  size?: 'sm' | 'md';
}) {
  const [value, setValue] = useState(color);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      title="Click for another color"
      aria-label="Change color"
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => setValue(await shuffleColor(kind, id)));
      }}
      className={cn(
        'shrink-0 rounded-full border border-black/10 transition-transform hover:scale-110 active:scale-95 disabled:opacity-60',
        size === 'sm' ? 'size-4' : 'size-7',
      )}
      style={{ background: value }}
    />
  );
}
