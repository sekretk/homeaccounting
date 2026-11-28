'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Page<T> = { rows: T[]; nextCursor: string | null };
type Row = { id: string; date: string };

const byDateDesc = (a: Row, b: Row) =>
  a.date < b.date ? 1 : a.date > b.date ? -1 : 0;

/**
 * Newest-first list with "load next chunk when the bottom is near" (chunk size is the API's,
 * see lib/config.ts). Returns a ref for the sentinel element placed after the last row.
 */
export function useInfiniteList<T extends Row>(url: string, initial: Page<T>) {
  const [rows, setRows] = useState(initial.rows);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    const r = await fetch(
      `${url}${url.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}`,
    );
    if (r.ok) {
      const page = (await r.json()) as Page<T>;
      setRows((prev) => [
        ...prev,
        ...page.rows.filter((x) => !prev.some((p) => p.id === x.id)),
      ]);
      setCursor(page.nextCursor);
    }
    setLoading(false);
  }, [url, cursor, loading]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => e[0].isIntersecting && loadMore(),
      { rootMargin: '400px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  return {
    rows,
    hasMore: !!cursor,
    loading,
    sentinel,
    add: (r: T) => setRows((prev) => [r, ...prev].sort(byDateDesc)),
    replace: (r: T) =>
      setRows((prev) =>
        prev.map((x) => (x.id === r.id ? r : x)).sort(byDateDesc),
      ),
    remove: (id: string) => setRows((prev) => prev.filter((x) => x.id !== id)),
  };
}

/** Group consecutive rows by day for sticky day headers. */
export function groupByDay<T extends Row>(rows: T[], value: (r: T) => number) {
  const groups: { day: string; rows: T[]; total: number }[] = [];
  for (const r of rows) {
    const last = groups[groups.length - 1];
    if (last?.day === r.date) {
      last.rows.push(r);
      last.total += value(r);
    } else groups.push({ day: r.date, rows: [r], total: value(r) });
  }
  return groups;
}
