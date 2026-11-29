'use client';

import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useSuggest, type SuggestKind } from '@/hooks/use-suggest';
import { cn } from '@/lib/utils';

export const NONE = 'none';

/**
 * Searchable picker over existing entries only (no "create new"). Options come from /api/suggest,
 * sorted by recent use. `allowNone` adds an explicit "No …" choice (value "none").
 */
export function Combobox({
  kind,
  value,
  onChange,
  placeholder,
  allowNone,
  noneLabel = 'None',
  invalid,
  className,
  autoOpen,
}: {
  kind: SuggestKind;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  allowNone?: boolean;
  noneLabel?: string;
  invalid?: boolean;
  className?: string;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!autoOpen);
  const data = useSuggest(kind);
  const selected = data?.options.find((o) => String(o.id) === value);
  const label = value === NONE ? noneLabel : selected?.name;

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className={cn(
            'w-full justify-between font-normal',
            !label && 'text-muted-foreground',
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected?.color && (
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: selected.color }}
              />
            )}
            <span className="truncate">{label ?? placeholder}</span>
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-(--radix-popover-trigger-width) min-w-64 p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={`Search ${kind}…`} />
          <CommandList>
            <CommandEmpty>{data ? 'Nothing found' : 'Loading…'}</CommandEmpty>
            <CommandGroup>
              {allowNone && (
                <CommandItem
                  value={`__none ${noneLabel}`}
                  onSelect={() => pick(NONE)}
                >
                  <Check
                    className={cn(value === NONE ? 'opacity-100' : 'opacity-0')}
                  />
                  <span className="text-muted-foreground">{noneLabel}</span>
                </CommandItem>
              )}
              {data?.options.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.name} #${o.id}`}
                  onSelect={() => pick(String(o.id))}
                >
                  <Check
                    className={cn(
                      String(o.id) === value ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  {o.color && (
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: o.color }}
                    />
                  )}
                  <span className="truncate">{o.name}</span>
                  {o.uses > 0 && (
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                      {o.uses}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** One-tap chips for the most used entries (top of /api/suggest). */
export function SuggestChips({
  kind,
  value,
  onPick,
}: {
  kind: SuggestKind;
  value: string;
  onPick: (v: string) => void;
}) {
  const data = useSuggest(kind);
  if (!data?.top.length) return null;
  const byId = new Map(data.options.map((o) => [o.id, o]));
  return (
    // one full-width row; as many of the most used as fit
    <div className="flex h-7 flex-wrap gap-1.5 overflow-hidden">
      {data.top.map((id) => {
        const o = byId.get(id);
        if (!o) return null;
        const active = String(id) === value;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onPick(String(id))}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-muted',
            )}
          >
            {o.name}
          </button>
        );
      })}
    </div>
  );
}
