'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Fetch a widget's own endpoint (/api/widgets/<id>) once on mount. */
export function useWidget<T>(url: string) {
  const [state, setState] = useState<{ data?: T; error?: boolean }>({});
  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => live && setState({ data }))
      .catch(() => live && setState({ error: true }));
    return () => {
      live = false;
    };
  }, [url]);
  return state;
}

/** Card chrome shared by every overview widget: title, optional action, skeleton, error. */
export function WidgetFrame({
  title,
  description,
  action,
  loading,
  error,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  loading?: boolean;
  error?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="flex items-center gap-2 text-sm text-destructive">
            <CircleAlert className="size-4" /> Couldn’t load this widget.
          </p>
        ) : loading ? (
          <div
            className="h-32 animate-pulse rounded-md bg-muted"
            aria-busy="true"
          />
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

export const rubShort = (n: number) =>
  Math.abs(n) >= 1e6
    ? `${(n / 1e6).toFixed(1)}M ₽`
    : Math.abs(n) >= 1e3
      ? `${Math.round(n / 1e3)}k ₽`
      : `${Math.round(n)} ₽`;
export const rubFull = (n: number) =>
  `${Math.round(n).toLocaleString('en-US')} ₽`;
