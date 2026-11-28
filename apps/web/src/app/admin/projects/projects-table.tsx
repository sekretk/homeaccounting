'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  CheckCircle2,
  CornerDownRight,
  Loader2,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { ColorSwatch } from '@/components/color-swatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { cn } from '@/lib/utils';
import {
  createProject,
  toggleProjectFinished,
  updateProjectField,
} from './actions';

export type ProjectRow = {
  id: number;
  name: string;
  description: string | null;
  parentId: number | null;
  color: string;
  finished: boolean;
  expenses: number;
  hasChildren: boolean;
};

function ParentSelect({
  row,
  roots,
  onChange,
}: {
  row?: ProjectRow;
  roots: ProjectRow[];
  onChange: (v: string) => void;
}) {
  // a project with sub-projects must stay top-level; parents are top-level projects only
  const locked = !!row?.hasChildren;
  return (
    <NativeSelect
      aria-label="Parent project"
      defaultValue={row?.parentId ? String(row.parentId) : ''}
      disabled={locked}
      title={locked ? 'Has sub-projects — stays top-level' : undefined}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">— top level —</option>
      {roots
        .filter((r) => r.id !== row?.id)
        .map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
    </NativeSelect>
  );
}

function Row({ row, roots }: { row: ProjectRow; roots: ProjectRow[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (
    field: 'name' | 'description' | 'parentId',
    value: string,
    current: string,
  ) => {
    if (value === current) return;
    start(async () => {
      const r = await updateProjectField(row.id, field, value);
      setError(r.ok ? null : r.error);
      if (r.ok && field === 'parentId') router.refresh(); // re-group the table
    });
  };
  const child = row.parentId != null;
  return (
    <>
      <tr
        className={cn(
          'border-t align-middle',
          row.finished && 'text-muted-foreground',
          !child && 'bg-muted/20',
        )}
      >
        <td className="py-2 pr-2 pl-4">
          <div className={cn('flex items-center gap-2', child && 'pl-6')}>
            {child && (
              <CornerDownRight className="size-4 shrink-0 text-muted-foreground" />
            )}
            <ColorSwatch
              kind="projects"
              id={row.id}
              color={row.color}
              size="sm"
            />
          </div>
        </td>
        <td className="min-w-44 py-2 pr-2">
          <Input
            defaultValue={row.name}
            aria-label="Name"
            className={cn('h-8', !child && 'font-medium')}
            onBlur={(e) => save('name', e.target.value.trim(), row.name)}
            onKeyDown={(e) =>
              e.key === 'Enter' && (e.target as HTMLInputElement).blur()
            }
          />
        </td>
        <td className="hidden min-w-48 py-2 pr-2 md:table-cell">
          <Input
            defaultValue={row.description ?? ''}
            placeholder="Description"
            aria-label="Description"
            className="h-8"
            onBlur={(e) =>
              save('description', e.target.value.trim(), row.description ?? '')
            }
            onKeyDown={(e) =>
              e.key === 'Enter' && (e.target as HTMLInputElement).blur()
            }
          />
        </td>
        <td className="hidden min-w-44 py-2 pr-2 sm:table-cell">
          <ParentSelect
            row={row}
            roots={roots}
            onChange={(v) =>
              save('parentId', v, row.parentId ? String(row.parentId) : '')
            }
          />
        </td>
        <td className="py-2 pr-2 text-right tabular-nums">
          <Link
            href={`/reports/projects/${row.id}`}
            className="text-sm text-muted-foreground hover:underline"
            title="Expenses directly on this project"
          >
            {row.expenses}
          </Link>
        </td>
        <td className="py-2 pr-4 text-right whitespace-nowrap">
          {pending && (
            <Loader2 className="mr-1 inline size-4 animate-spin text-muted-foreground" />
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              start(async () => void (await toggleProjectFinished(row.id)))
            }
            title={
              row.finished ? 'Reopen' : 'Mark finished (hidden from pickers)'
            }
          >
            {row.finished ? (
              <>
                <RotateCcw /> Reopen
              </>
            ) : (
              <>
                <CheckCircle2 /> Finish
              </>
            )}
          </Button>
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

function NewProject({ roots }: { roots: ProjectRow[] }) {
  const [form, setForm] = useState({ name: '', description: '', parentId: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createProject(form);
          if (!r.ok) return setError(r.error);
          setError(null);
          setForm({ name: '', description: '', parentId: form.parentId });
        });
      }}
    >
      <Input
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="New project name"
        required
      />
      <Input
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        placeholder="Description (optional)"
      />
      <NativeSelect
        aria-label="Parent project"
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

/** Root projects, each followed by its sub-projects (two levels only). */
export function ProjectsTable({
  rows,
  showFinished,
}: {
  rows: ProjectRow[];
  showFinished: boolean;
}) {
  const sortName = (a: ProjectRow, b: ProjectRow) =>
    a.name.localeCompare(b.name, 'ru');
  const roots = rows.filter((r) => r.parentId == null).sort(sortName);
  const visible = (r: ProjectRow) => showFinished || !r.finished;
  const ordered = roots
    .flatMap((r) => [
      r,
      ...rows.filter((c) => c.parentId === r.id).sort(sortName),
    ])
    .filter(visible);
  const activeRoots = roots.filter((r) => !r.finished);
  return (
    <div className="grid gap-4">
      <Card>
        <CardContent>
          <NewProject roots={activeRoots} />
        </CardContent>
      </Card>
      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="py-2 pl-4 text-left font-medium">Color</th>
                <th className="py-2 text-left font-medium">Name</th>
                <th className="hidden py-2 text-left font-medium md:table-cell">
                  Description
                </th>
                <th className="hidden py-2 text-left font-medium sm:table-cell">
                  Parent
                </th>
                <th className="py-2 pr-2 text-right font-medium">Expenses</th>
                <th className="py-2 pr-4 text-right font-medium">
                  <span className="sr-only">Status</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((r) => (
                <Row key={r.id} row={r} roots={roots} />
              ))}
            </tbody>
          </table>
          {!ordered.length && (
            <p className="p-6 text-sm text-muted-foreground">
              No projects yet.
            </p>
          )}
        </CardContent>
      </Card>
      {rows.some((r) => r.finished) && (
        <Badge variant="outline" className="justify-self-start">
          finished projects are hidden from pickers
        </Badge>
      )}
    </div>
  );
}
