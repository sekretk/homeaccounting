'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  CornerDownRight,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ColorSwatch } from '@/components/color-swatch';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { cn } from '@/lib/utils';

export type TreeRow = {
  id: number;
  name: string;
  description?: string | null;
  parentId: number | null;
  color?: string;
  /** finished project / archived category */
  closed: boolean;
  uses: number;
  hasChildren: boolean;
};

export type Result = { ok: true } | { ok: false; error: string };
export type TreeField = 'name' | 'description' | 'parentId';

export type TreeActions = {
  create: (input: {
    name: string;
    description: string;
    parentId: string;
  }) => Promise<Result>;
  update: (id: number, field: TreeField, value: string) => Promise<Result>;
  toggleClosed: (id: number) => Promise<Result>;
  remove: (id: number) => Promise<Result>;
};

type Config = {
  /** singular noun: "project", "category" */
  noun: string;
  colorKind?: 'projects';
  withDescription?: boolean;
  /** closing verb pair: Finish/Reopen or Archive/Restore */
  closeVerb: 'finish' | 'archive';
  usesLabel: string;
  /** uses link = prefix + id (must be serializable: passed from a server page) */
  usesHrefPrefix?: string;
};

// hover-revealed on pointer devices; always visible on touch screens (mobile first)
const HOVER =
  'transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100';

function DeleteButton({
  row,
  onDelete,
}: {
  row: TreeRow;
  onDelete: () => void;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  const blocked = row.uses > 0 || row.hasChildren;
  if (blocked)
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled
        title={
          row.hasChildren
            ? 'Has sub-entries — delete or move them first'
            : 'In use — archive/finish it instead'
        }
      >
        <Trash2 />
      </Button>
    );
  return armed ? (
    <Button variant="destructive" size="sm" onClick={onDelete}>
      <Trash2 /> Confirm delete
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="sm"
      title="Delete"
      aria-label="Delete"
      onClick={() => setArmed(true)}
    >
      <Trash2 />
    </Button>
  );
}

function Row({
  row,
  roots,
  cfg,
  actions,
}: {
  row: TreeRow;
  roots: TreeRow[];
  cfg: Config;
  actions: TreeActions;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, refresh = false) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? null : r.error);
      if (r.ok && refresh) router.refresh();
    });
  const save = (field: TreeField, value: string, current: string) =>
    value !== current &&
    run(() => actions.update(row.id, field, value), field === 'parentId');
  const child = row.parentId != null;
  const locked = row.hasChildren;
  const finish = cfg.closeVerb === 'finish';
  const blur = (e: React.KeyboardEvent<HTMLInputElement>) =>
    e.key === 'Enter' && e.currentTarget.blur();
  return (
    <>
      <tr
        className={cn(
          'group border-t align-middle',
          row.closed && 'text-muted-foreground',
          !child && 'bg-muted/20',
        )}
      >
        <td className="py-2 pr-2 pl-4">
          <div className={cn('flex items-center gap-2', child && 'pl-6')}>
            {child && (
              <CornerDownRight className="size-4 shrink-0 text-muted-foreground" />
            )}
            {cfg.colorKind && row.color && (
              <ColorSwatch
                kind={cfg.colorKind}
                id={row.id}
                color={row.color}
                size="sm"
              />
            )}
          </div>
        </td>
        <td className="min-w-44 py-2 pr-2">
          <Input
            defaultValue={row.name}
            aria-label="Name"
            className={cn('h-8', !child && 'font-medium')}
            onBlur={(e) => save('name', e.target.value.trim(), row.name)}
            onKeyDown={blur}
          />
        </td>
        {cfg.withDescription && (
          <td className="hidden min-w-48 py-2 pr-2 md:table-cell">
            <Input
              defaultValue={row.description ?? ''}
              placeholder="Description"
              aria-label="Description"
              className="h-8"
              onBlur={(e) =>
                save(
                  'description',
                  e.target.value.trim(),
                  row.description ?? '',
                )
              }
              onKeyDown={blur}
            />
          </td>
        )}
        <td className="hidden min-w-44 py-2 pr-2 sm:table-cell">
          <NativeSelect
            aria-label="Parent"
            defaultValue={row.parentId ? String(row.parentId) : ''}
            disabled={locked}
            title={locked ? 'Has sub-entries — stays top-level' : undefined}
            onChange={(e) =>
              save(
                'parentId',
                e.target.value,
                row.parentId ? String(row.parentId) : '',
              )
            }
          >
            <option value="">— top level —</option>
            {roots
              .filter((r) => r.id !== row.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </NativeSelect>
        </td>
        <td className="py-2 pr-2 text-right tabular-nums">
          {cfg.usesHrefPrefix ? (
            <Link
              href={cfg.usesHrefPrefix + row.id}
              className="text-sm text-muted-foreground hover:underline"
            >
              {row.uses}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">{row.uses}</span>
          )}
        </td>
        <td className="py-2 pr-4 text-right whitespace-nowrap">
          {pending && (
            <Loader2 className="mr-1 inline size-4 animate-spin text-muted-foreground" />
          )}
          <span className={cn('inline-flex gap-1', HOVER)}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => run(() => actions.toggleClosed(row.id))}
            >
              {row.closed ? (
                finish ? (
                  <>
                    <RotateCcw /> Reopen
                  </>
                ) : (
                  <>
                    <ArchiveRestore /> Restore
                  </>
                )
              ) : finish ? (
                <>
                  <CheckCircle2 /> Finish
                </>
              ) : (
                <>
                  <Archive /> Archive
                </>
              )}
            </Button>
            <DeleteButton
              row={row}
              onDelete={() => run(() => actions.remove(row.id), true)}
            />
          </span>
        </td>
      </tr>
      {error && (
        <tr>
          <td colSpan={6} className="px-4 pb-2 text-sm text-destructive">
            {error}
          </td>
        </tr>
      )}
    </>
  );
}

function NewRow({
  roots,
  cfg,
  actions,
}: {
  roots: TreeRow[];
  cfg: Config;
  actions: TreeActions;
}) {
  const [form, setForm] = useState({ name: '', description: '', parentId: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className={cn(
        'grid gap-2',
        cfg.withDescription
          ? 'sm:grid-cols-[1fr_1fr_1fr_auto]'
          : 'sm:grid-cols-[1fr_1fr_auto]',
      )}
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await actions.create(form);
          if (!r.ok) return setError(r.error);
          setError(null);
          setForm({ name: '', description: '', parentId: form.parentId });
        });
      }}
    >
      <Input
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder={`New ${cfg.noun} name`}
        required
      />
      {cfg.withDescription && (
        <Input
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Description (optional)"
        />
      )}
      <NativeSelect
        aria-label="Parent"
        value={form.parentId}
        onChange={(e) => setForm({ ...form, parentId: e.target.value })}
      >
        <option value="">— top level —</option>
        {roots.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </NativeSelect>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Plus />} Add
      </Button>
      {error && (
        <p className="text-sm text-destructive sm:col-span-4">{error}</p>
      )}
    </form>
  );
}

/**
 * Two-level table (root + sub-entries), edited inline. `rows` arrive already ordered (by activity);
 * each root is followed by its children in the same order.
 */
export function TwoLevelTable({
  rows,
  showClosed,
  cfg,
  actions,
}: {
  rows: TreeRow[];
  showClosed: boolean;
  cfg: Config;
  actions: TreeActions;
}) {
  const roots = rows.filter((r) => r.parentId == null);
  const ordered = roots
    .flatMap((r) => [r, ...rows.filter((c) => c.parentId === r.id)])
    .filter((r) => showClosed || !r.closed);
  return (
    <div className="grid gap-4">
      <Card>
        <CardContent>
          <NewRow
            roots={roots.filter((r) => !r.closed)}
            cfg={cfg}
            actions={actions}
          />
        </CardContent>
      </Card>
      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-2 pl-4 text-left font-medium">
                  <span className="sr-only">Level</span>
                </th>
                <th className="py-2 text-left font-medium">Name</th>
                {cfg.withDescription && (
                  <th className="hidden py-2 text-left font-medium md:table-cell">
                    Description
                  </th>
                )}
                <th className="hidden py-2 text-left font-medium sm:table-cell">
                  Parent
                </th>
                <th className="py-2 pr-2 text-right font-medium">
                  {cfg.usesLabel}
                </th>
                <th className="py-2 pr-4">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((r) => (
                <Row
                  key={r.id}
                  row={r}
                  roots={roots}
                  cfg={cfg}
                  actions={actions}
                />
              ))}
            </tbody>
          </table>
          {!ordered.length && (
            <p className="p-6 text-sm text-muted-foreground">
              Nothing here yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
