import Link from 'next/link';
import { Prisma, prisma } from '@homeaccounting/db';
import {
  importSummary,
  issueLabel,
  unresolvedNames,
  type NameKind,
} from '@homeaccounting/db/import';
import { CheckCircle2, CircleAlert, Trash2, Undo2 } from 'lucide-react';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  clearValue,
  createValue,
  discardRow,
  discardSheet,
  mapValue,
  restoreSheet,
} from './actions';
import {
  RowEditor,
  SubmitButton,
  UploadForm,
  type EditableRow,
} from './client';

export const dynamic = 'force-dynamic';

const TABS = [
  { id: 'mappings', label: 'Map names' },
  { id: 'review', label: 'Review rows' },
  { id: 'sheets', label: 'Sheets' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const KIND_LABEL: Record<NameKind, string> = {
  category: 'Categories',
  project: 'Projects',
  bank: 'Banks',
  counterparty: 'Counterparties',
  source: 'Income sources',
};
const PAGE_SIZE = 50;
const nf = new Intl.NumberFormat('en-US');

type Search = {
  tab?: string;
  type?: string;
  sheet?: string;
  page?: string;
  uploaded?: string;
  staged?: string;
  imported?: string;
  pending?: string;
  kept?: string;
  error?: string;
};

function href(base: Search, patch: Partial<Search>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({
    tab: base.tab,
    type: base.type,
    sheet: base.sheet,
    ...patch,
  }))
    if (v) q.set(k, String(v));
  return `/import?${q}`;
}

async function Datalists() {
  const [c, p, b, cp, s] = await Promise.all([
    prisma.category.findMany({
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.project.findMany({
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.bank.findMany({ select: { name: true }, orderBy: { name: 'asc' } }),
    prisma.counterparty.findMany({
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.incomeSource.findMany({
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  const lists: [string, { name: string }[]][] = [
    ['category', c],
    ['project', p],
    ['bank', b],
    ['counterparty', cp],
    ['source', s],
  ];
  return (
    <>
      {lists.map(([k, items]) => (
        <datalist key={k} id={`dl-${k}`}>
          {items.map((i) => (
            <option key={i.name} value={i.name} />
          ))}
        </datalist>
      ))}
    </>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: 'good' | 'warn';
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle
          className={cn(
            'text-2xl tabular-nums',
            tone === 'good' && 'text-emerald-600 dark:text-emerald-400',
            tone === 'warn' && 'text-amber-600 dark:text-amber-400',
          )}
        >
          {nf.format(value)}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}

async function MappingsTab() {
  const names = await unresolvedNames();
  if (!names.length)
    return (
      <p className="text-sm text-muted-foreground">
        No unknown names left — everything resolves. 🎉
      </p>
    );
  const groups = new Map<NameKind, typeof names>();
  for (const n of names) groups.set(n.kind, [...(groups.get(n.kind) ?? []), n]);
  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        Each name below is used by rows but isn’t in your dictionary. Fix it
        once and every row using it is retried: <b>Map</b> to an existing entry
        (start typing for suggestions), <b>Create</b> it as a new entry, or{' '}
        <b>Clear</b> to import those rows without it.
      </p>
      {[...groups.entries()].map(([kind, items]) => (
        <Card key={kind}>
          <CardHeader>
            <CardTitle>
              {KIND_LABEL[kind]}{' '}
              <Badge variant="secondary">{items.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Name in spreadsheet</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead className="pr-6">Resolve</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((n) => (
                  <TableRow key={n.value}>
                    <TableCell className="pl-6 font-medium">
                      {n.value}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {nf.format(n.count)}
                    </TableCell>
                    <TableCell className="pr-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <form action={mapValue} className="flex gap-2">
                          <input type="hidden" name="kind" value={kind} />
                          <input type="hidden" name="value" value={n.value} />
                          <Input
                            name="target"
                            list={`dl-${kind}`}
                            placeholder={`Existing ${kind}…`}
                            className="h-8 w-44"
                            autoComplete="off"
                            required
                          />
                          <SubmitButton size="sm">Map</SubmitButton>
                        </form>
                        <form action={createValue}>
                          <input type="hidden" name="kind" value={kind} />
                          <input type="hidden" name="value" value={n.value} />
                          <SubmitButton size="sm" variant="outline">
                            Create
                          </SubmitButton>
                        </form>
                        <form action={clearValue}>
                          <input type="hidden" name="kind" value={kind} />
                          <input type="hidden" name="value" value={n.value} />
                          <SubmitButton size="sm" variant="ghost">
                            Clear
                          </SubmitButton>
                        </form>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

async function ReviewTab({
  sp,
  issueTypes,
}: {
  sp: Search;
  issueTypes: { type: string; count: number }[];
}) {
  const page = Math.max(1, Number(sp.page) || 1);
  const typeFilter = sp.type
    ? Prisma.sql`AND EXISTS (SELECT 1 FROM unnest(issues) c WHERE c LIKE ${sp.type + '%'})`
    : Prisma.empty;
  const sheetFilter = sp.sheet
    ? Prisma.sql`AND sheet = ${sp.sheet}`
    : Prisma.empty;
  const [ids, [{ total }]] = await Promise.all([
    prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM import_rows WHERE status = 'pending' ${typeFilter} ${sheetFilter}
      ORDER BY id LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    prisma.$queryRaw<{ total: bigint }[]>`
      SELECT COUNT(*) AS total FROM import_rows WHERE status = 'pending' ${typeFilter} ${sheetFilter}`,
  ]);
  const rows = await prisma.importRow.findMany({
    where: { id: { in: ids.map((i) => i.id) } },
    orderBy: { id: 'asc' },
  });
  const pages = Math.max(1, Math.ceil(Number(total) / PAGE_SIZE));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant={!sp.type ? 'default' : 'outline'}>
          <Link href={href(sp, { type: undefined, page: undefined })}>All</Link>
        </Button>
        {issueTypes.map((i) => (
          <Button
            key={i.type}
            asChild
            size="sm"
            variant={sp.type === i.type ? 'default' : 'outline'}
          >
            <Link href={href(sp, { type: i.type, page: undefined })}>
              {issueLabel(
                i.type.startsWith('unknown:') ? `${i.type}:…` : i.type,
              ).replace(' “…”', '')}
              <Badge variant="secondary" className="ml-1">
                {nf.format(i.count)}
              </Badge>
            </Link>
          </Button>
        ))}
      </div>
      {sp.sheet && (
        <p className="text-sm">
          Sheet <b>{sp.sheet}</b> ·{' '}
          <Link
            className="underline"
            href={href(sp, { sheet: undefined, page: undefined })}
          >
            show all sheets
          </Link>
        </p>
      )}
      <Card className="py-0">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Where</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Category / source</TableHead>
                <TableHead>Problems</TableHead>
                <TableHead className="pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const labels = r.issues.map(issueLabel);
                const inherited = (r.extra as Record<string, string> | null)
                  ?.dateInherited;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="pl-4 text-xs text-muted-foreground">
                      <Link
                        className="hover:underline"
                        href={href(sp, { sheet: r.sheet, page: undefined })}
                      >
                        {r.sheet}
                      </Link>
                      <div>row {r.rowNumber}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {r.date}
                      {inherited && (
                        <div
                          className="text-xs text-muted-foreground"
                          title="Date copied from the row above"
                        >
                          ↑ from above
                        </div>
                      )}
                    </TableCell>
                    <TableCell
                      className="max-w-56 truncate"
                      title={r.description ?? ''}
                    >
                      {r.description}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.amount}
                    </TableCell>
                    <TableCell>
                      {r.kind === 'income' ? r.source : r.category}
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-72 flex-wrap gap-1">
                        {labels.map((l) => (
                          <Badge
                            key={l}
                            variant="outline"
                            className="border-amber-500/50 text-amber-700 dark:text-amber-300"
                          >
                            {l}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end">
                        <RowEditor
                          row={r as unknown as EditableRow}
                          issues={labels}
                        />
                        <form action={discardRow}>
                          <input type="hidden" name="id" value={r.id} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            aria-label="Discard row"
                            title="Discard row"
                          >
                            <Trash2 />
                          </Button>
                        </form>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {!rows.length && (
            <p className="p-6 text-sm text-muted-foreground">
              Nothing to review here.
            </p>
          )}
        </CardContent>
      </Card>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {nf.format(Number(total))} rows · page {page} of {pages}
        </span>
        <div className="flex gap-2">
          <Button asChild size="sm" variant="outline" disabled={page <= 1}>
            <Link
              aria-disabled={page <= 1}
              className={cn(page <= 1 && 'pointer-events-none opacity-50')}
              href={href(sp, { page: String(page - 1) })}
            >
              Previous
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link
              aria-disabled={page >= pages}
              className={cn(page >= pages && 'pointer-events-none opacity-50')}
              href={href(sp, { page: String(page + 1) })}
            >
              Next
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function SheetsTab({
  sheets,
  sp,
}: {
  sheets: Awaited<ReturnType<typeof importSummary>>['sheets'];
  sp: Search;
}) {
  return (
    <Card className="py-0">
      <CardContent className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Sheet</TableHead>
              <TableHead className="text-right">Imported</TableHead>
              <TableHead className="text-right">To review</TableHead>
              <TableHead className="text-right">Discarded</TableHead>
              <TableHead className="pr-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sheets.map((s) => (
              <TableRow key={s.sheet}>
                <TableCell className="pl-4 font-medium">{s.sheet}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {nf.format(s.imported)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {s.pending ? (
                    <Link
                      className="text-amber-600 underline dark:text-amber-400"
                      href={href({ tab: 'review' }, { sheet: s.sheet })}
                    >
                      {nf.format(s.pending)}
                    </Link>
                  ) : (
                    0
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {nf.format(s.discarded)}
                </TableCell>
                <TableCell className="pr-4">
                  <div className="flex justify-end gap-2">
                    {s.pending > 0 && (
                      <form action={discardSheet}>
                        <input type="hidden" name="sheet" value={s.sheet} />
                        <SubmitButton size="sm" variant="outline">
                          <Trash2 /> Discard {nf.format(s.pending)}
                        </SubmitButton>
                      </form>
                    )}
                    {s.discarded > 0 && (
                      <form action={restoreSheet}>
                        <input type="hidden" name="sheet" value={s.sheet} />
                        <SubmitButton size="sm" variant="ghost">
                          <Undo2 /> Restore
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireUser();
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === sp.tab)
    ? (sp.tab as Tab)
    : 'mappings';
  const s = await importSummary();
  const total = s.imported + s.pending + s.discarded;
  const done = total
    ? Math.round(((s.imported + s.discarded) / total) * 100)
    : 0;

  return (
    <>
      <Datalists />
      <PageHeader
        title="Import"
        description="Upload import.json / unsorted.json made by npm run data:convert. Clean rows are imported right away; the rest wait here until you fix or discard them."
      />

      {sp.error && (
        <Alert variant="destructive" className="mb-4">
          <CircleAlert />
          <AlertTitle>Upload failed</AlertTitle>
          <AlertDescription>{sp.error}</AlertDescription>
        </Alert>
      )}
      {sp.uploaded && (
        <Alert className="mb-4">
          <CheckCircle2 />
          <AlertTitle>File loaded</AlertTitle>
          <AlertDescription>
            {nf.format(Number(sp.staged))} new rows staged,{' '}
            {nf.format(Number(sp.imported))} imported,{' '}
            {nf.format(Number(sp.pending))} need review
            {Number(sp.kept) > 0 &&
              `, ${nf.format(Number(sp.kept))} already imported/discarded rows left untouched`}
            .
          </AlertDescription>
        </Alert>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Upload import file</CardTitle>
          <CardDescription>
            Re-uploading is safe: rows already imported or discarded are kept as
            they are, the rest are refreshed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UploadForm />
        </CardContent>
      </Card>

      {total > 0 && (
        <>
          <div className="mb-2 grid grid-cols-3 gap-3">
            <Stat label="Imported" value={s.imported} tone="good" />
            <Stat
              label="To review"
              value={s.pending}
              tone={s.pending ? 'warn' : undefined}
            />
            <Stat label="Discarded" value={s.discarded} />
          </div>
          <div className="mb-6 flex items-center gap-3 text-sm text-muted-foreground">
            <Progress value={done} className="h-2" />
            <span className="whitespace-nowrap tabular-nums">{done}% done</span>
          </div>

          <div className="mb-4 inline-flex rounded-lg bg-muted p-1">
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={href({}, { tab: t.id })}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  tab === t.id
                    ? 'bg-background shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
              </Link>
            ))}
          </div>

          {tab === 'mappings' && <MappingsTab />}
          {tab === 'review' && (
            <ReviewTab sp={{ ...sp, tab }} issueTypes={s.issues} />
          )}
          {tab === 'sheets' && <SheetsTab sheets={s.sheets} sp={sp} />}
        </>
      )}
    </>
  );
}
