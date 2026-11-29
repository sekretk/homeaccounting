'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Loader2,
  Star,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ColorSwatch } from '@/components/color-swatch';
import { saveDictItem, setDefaultBank } from './actions';
import type { DictItem } from './dict';

/** Rename on blur, color on change, archive/restore toggle. */
export function DictRow({
  dict,
  item,
  withColor,
  href,
}: {
  dict: string;
  item: DictItem;
  withColor: boolean;
  /** e.g. a vehicle's garage page */
  href?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (data: Parameters<typeof saveDictItem>[2]) =>
    start(async () => {
      const r = await saveDictItem(dict, item.id, data);
      setError('error' in r ? (r.error ?? null) : null);
    });

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 px-4 py-2',
        item.archived && 'bg-muted/40',
      )}
    >
      {withColor && item.color && (
        <ColorSwatch kind="sources" id={item.id} color={item.color} />
      )}
      <Input
        defaultValue={item.name}
        aria-label="Name"
        className={cn(
          'min-w-40 flex-1',
          item.archived && 'text-muted-foreground',
        )}
        onBlur={(e) =>
          e.target.value.trim() !== item.name && save({ name: e.target.value })
        }
        onKeyDown={(e) =>
          e.key === 'Enter' && (e.target as HTMLInputElement).blur()
        }
      />
      {item.extra && <Badge variant="outline">{item.extra}</Badge>}
      {dict === 'banks' &&
        (item.isDefault ? (
          <Badge title="Preselected when adding an expense">default</Badge>
        ) : (
          !item.archived && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                start(async () => void (await setDefaultBank(item.id)))
              }
            >
              <Star /> Make default
            </Button>
          )
        ))}
      {href && (
        <Button asChild variant="outline" size="sm">
          <Link href={href}>
            Open <ChevronRight />
          </Link>
        </Button>
      )}
      <span
        className="w-14 text-right text-sm text-muted-foreground tabular-nums"
        title="Records using it"
      >
        {item.uses}
      </span>
      {pending && (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      )}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => save({ archived: !item.archived })}
        title={item.archived ? 'Restore' : 'Archive (hide from pickers)'}
      >
        {item.archived ? (
          <>
            <ArchiveRestore /> Restore
          </>
        ) : (
          <>
            <Archive /> Archive
          </>
        )}
      </Button>
      {error && <p className="w-full text-sm text-destructive">{error}</p>}
    </div>
  );
}
