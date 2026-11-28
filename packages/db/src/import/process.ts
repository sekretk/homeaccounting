import { randomUUID } from 'node:crypto';
import { prisma, type Prisma } from '../index';
import type { ParsedWorkbook } from './parse';

/** Name fields that must resolve to a dictionary entity. */
export const NAME_KINDS = [
  'category',
  'project',
  'bank',
  'counterparty',
  'source',
] as const;
export type NameKind = (typeof NAME_KINDS)[number];

/*
 * Issue codes stored in import_rows.issues:
 *   unknown:<kind>:<raw value>   name not in dictionary and not mapped
 *   missing:category | missing:amount | missing:date
 *   invalid:date | invalid:amount | invalid:coefficient | range:date
 *   layout:unknown               sheet layout not recognised (fill fields by hand or discard)
 */
export const issueLabel = (code: string) => {
  const [type, a, ...rest] = code.split(':');
  const value = rest.join(':');
  if (type === 'unknown') return `Unknown ${a} “${value}”`;
  if (type === 'missing') return `Missing ${a}`;
  if (type === 'invalid') return `Invalid ${a}`;
  if (type === 'range')
    return `${a[0].toUpperCase()}${a.slice(1)} out of range`;
  if (type === 'layout') return 'Unrecognised sheet layout';
  return code;
};

const norm = (s: string) => s.trim().toLowerCase();
const CHUNK = 1000;

function chunks<T>(list: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function parseDate(s: string | null): { date?: Date; issue?: string } {
  if (!s) return { issue: 'missing:date' };
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)))
    [y, mo, d] = [+m[3], +m[2], +m[1]];
  else return { issue: 'invalid:date' };
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d)
    return { issue: 'invalid:date' };
  if (y < 2000 || y > new Date().getUTCFullYear() + 1)
    return { issue: 'range:date' };
  return { date };
}

export function parseNumber(
  s: string | null | undefined,
): number | null | undefined {
  if (s == null || s === '') return null; // empty
  const n = Number(String(s).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : undefined; // undefined = invalid
}

type Lookup = Record<NameKind, Map<string, number>>;

async function loadLookup(): Promise<{
  lookup: Lookup;
  mappings: Map<string, number | null>;
}> {
  const [categories, projects, banks, counterparties, sources, mappingRows] =
    await Promise.all([
      prisma.category.findMany({ select: { id: true, name: true } }),
      prisma.project.findMany({ select: { id: true, name: true } }),
      prisma.bank.findMany({ select: { id: true, name: true } }),
      prisma.counterparty.findMany({ select: { id: true, name: true } }),
      prisma.incomeSource.findMany({ select: { id: true, name: true } }),
      prisma.importMapping.findMany(),
    ]);
  const m = (l: { id: number; name: string }[]) =>
    new Map(l.map((x) => [norm(x.name), x.id]));
  return {
    lookup: {
      category: m(categories),
      project: m(projects),
      bank: m(banks),
      counterparty: m(counterparties),
      source: m(sources),
    },
    mappings: new Map(
      mappingRows.map((r) => [`${r.kind}:${r.value}`, r.targetId]),
    ),
  };
}

/** Resolve a raw name: dictionary match → mapping → issue. Empty stays empty. */
function resolver(lookup: Lookup, mappings: Map<string, number | null>) {
  return (
    kind: NameKind,
    raw: string | null,
    issues: string[],
  ): number | null => {
    if (!raw || !raw.trim()) return null;
    const key = norm(raw);
    const direct = lookup[kind].get(key);
    if (direct != null) return direct;
    const mapped = mappings.get(`${kind}:${key}`);
    if (mapped !== undefined) return mapped;
    issues.push(`unknown:${kind}:${raw.trim()}`);
    return null;
  };
}

/** Upload: refresh dictionaries from the sheet and (re)stage rows. Imported/discarded rows are kept. */
export async function stageWorkbook(wb: ParsedWorkbook) {
  const d = wb.dictionary;
  const names = (l: string[]) => l.map((name) => ({ name }));
  await prisma.$transaction([
    prisma.category.createMany({
      data: names(d.categories),
      skipDuplicates: true,
    }),
    prisma.tag.createMany({ data: names(d.tags), skipDuplicates: true }),
    prisma.counterparty.createMany({
      data: names(d.counterparties),
      skipDuplicates: true,
    }),
    prisma.bank.createMany({ data: names(d.banks), skipDuplicates: true }),
    prisma.incomeSource.createMany({
      data: names(d.sources),
      skipDuplicates: true,
    }),
    prisma.project.createMany({ data: d.projects, skipDuplicates: true }),
  ]);

  const existing = await prisma.importRow.findMany({
    select: { id: true, sheet: true, rowNumber: true, status: true },
  });
  const byKey = new Map(
    existing.map((r) => [`${r.sheet}\u0000${r.rowNumber}`, r]),
  );
  const fresh = [];
  const refresh = [];
  for (const r of wb.rows) {
    const e = byKey.get(`${r.sheet}\u0000${r.rowNumber}`);
    const data = { ...r, extra: r.extra ?? undefined };
    if (!e) fresh.push(data);
    else if (e.status === 'pending') refresh.push({ id: e.id, data });
  }
  for (const c of chunks(fresh))
    await prisma.importRow.createMany({ data: c, skipDuplicates: true });
  for (const c of chunks(refresh, 200))
    await prisma.$transaction(
      c.map(({ id, data }) => prisma.importRow.update({ where: { id }, data })),
    );

  const result = await processPending();
  return {
    ...result,
    staged: fresh.length,
    refreshed: refresh.length,
    skippedDone: wb.rows.length - fresh.length - refresh.length,
  };
}

/** Try to turn pending rows into expenses/incomes. Rows that still have issues stay pending. */
export async function processPending(ids?: number[]) {
  const { lookup, mappings } = await loadLookup();
  const resolve = resolver(lookup, mappings);
  const tagIds = new Map(
    (await prisma.tag.findMany()).map((t) => [norm(t.name), t.id]),
  );

  let imported = 0;
  let stillPending = 0;
  let cursor = 0;
  for (;;) {
    const rows = await prisma.importRow.findMany({
      where: {
        status: 'pending',
        id: ids ? { in: ids, gt: cursor } : { gt: cursor },
      },
      orderBy: { id: 'asc' },
      take: CHUNK,
    });
    if (!rows.length) break;
    cursor = rows[rows.length - 1].id;

    // Auto-create free-form tags (tags are not part of the strict dictionary check).
    const newTags = new Set<string>();
    for (const r of rows)
      for (const t of (r.tags ?? '')
        .split(/[,;]/)
        .map((x) => x.trim())
        .filter(Boolean))
        if (!tagIds.has(norm(t))) newTags.add(t);
    if (newTags.size) {
      await prisma.tag.createMany({
        data: [...newTags].map((name) => ({ name })),
        skipDuplicates: true,
      });
      for (const t of await prisma.tag.findMany())
        tagIds.set(norm(t.name), t.id);
    }

    const expenses: Prisma.ExpenseCreateManyInput[] = [];
    const expenseTags: { expenseId: string; tagId: number }[] = [];
    const incomes: Prisma.IncomeCreateManyInput[] = [];
    const done: {
      id: number;
      expenseId: string | null;
      incomeId: string | null;
    }[] = [];
    const failed: { id: number; issues: string[] }[] = [];

    for (const r of rows) {
      const issues: string[] = [];
      const extra = (r.extra ?? {}) as Record<string, string | null>;
      if (extra.layout === 'unknown' && !r.date && !r.amount)
        issues.push('layout:unknown');
      const { date, issue: dateIssue } = parseDate(r.date);
      if (dateIssue && !issues.includes('layout:unknown'))
        issues.push(dateIssue);

      if (r.kind === 'expense') {
        const amount = parseNumber(r.amount);
        if (amount === null && !issues.includes('layout:unknown'))
          issues.push('missing:amount');
        if (amount === undefined) issues.push('invalid:amount');
        const coefficient = parseNumber(r.coefficient);
        if (
          coefficient === undefined ||
          (coefficient != null && (coefficient < 0 || coefficient > 1))
        )
          issues.push('invalid:coefficient');
        const categoryId = resolve('category', r.category, issues);
        if (!r.category?.trim() && !issues.includes('layout:unknown'))
          issues.push('missing:category');
        const projectId = resolve('project', r.project, issues);
        const bankId = resolve('bank', r.bank, issues);
        const counterpartyId = resolve('counterparty', r.counterparty, issues);
        if (issues.length) {
          failed.push({ id: r.id, issues });
          continue;
        }
        const id = randomUUID();
        expenses.push({
          id,
          date: date!,
          description: r.description ?? '',
          amount: amount!,
          coefficient: coefficient ?? 1,
          categoryId,
          projectId,
          bankId,
          counterpartyId,
        });
        for (const t of new Set(
          (r.tags ?? '')
            .split(/[,;]/)
            .map((x) => norm(x))
            .filter(Boolean),
        ))
          expenseTags.push({ expenseId: id, tagId: tagIds.get(t)! });
        done.push({ id: r.id, expenseId: id, incomeId: null });
      } else {
        const num = (s: string | null | undefined, field: string) => {
          const n = parseNumber(s);
          if (n === undefined) issues.push(`invalid:${field}`);
          return n ?? null;
        };
        const amountRub = num(r.amount, 'amount');
        const amountUsd = num(extra.usd, 'usd');
        const amountUzs = num(extra.uzs, 'uzs');
        if (
          amountRub == null &&
          amountUsd == null &&
          amountUzs == null &&
          !issues.some((i) => i.startsWith('invalid'))
        )
          issues.push('missing:amount');
        const sourceId = resolve('source', r.source, issues);
        const income = {
          withheldUsd: num(extra.withheldUsd, 'withheld'),
          rateUsdRub: num(extra.rateUsdRub, 'rate'),
          rateUzsRub: num(extra.rateUzsRub, 'rate'),
          taxRate: num(extra.taxRate, 'tax rate'),
          taxDue: num(extra.taxDue, 'tax due'),
        };
        if (issues.length) {
          failed.push({ id: r.id, issues: [...new Set(issues)] });
          continue;
        }
        const id = randomUUID();
        incomes.push({
          id,
          date: date!,
          description: r.description ?? '',
          sourceId,
          amountRub,
          amountUsd,
          amountUzs,
          ...income,
          taxPaid: ['1', 'да', 'yes', 'true'].includes(
            norm(extra.taxPaid ?? ''),
          ),
          comment: extra.comment ?? null,
        });
        done.push({ id: r.id, expenseId: null, incomeId: id });
      }
    }

    await prisma.$transaction(
      async (tx) => {
        if (expenses.length) await tx.expense.createMany({ data: expenses });
        if (expenseTags.length)
          await tx.expenseTag.createMany({
            data: expenseTags,
            skipDuplicates: true,
          });
        if (incomes.length) await tx.income.createMany({ data: incomes });
        if (done.length)
          await tx.$executeRaw`
          UPDATE import_rows SET status = 'imported', issues = '{}', updated_at = now(),
                 expense_id = v.eid, income_id = v.iid
          FROM unnest(${done.map((d) => d.id)}::int[], ${done.map((d) => d.expenseId)}::text[],
                      ${done.map((d) => d.incomeId)}::text[]) AS v(id, eid, iid)
          WHERE import_rows.id = v.id`;
        if (failed.length)
          await tx.$executeRaw`
          UPDATE import_rows SET issues = ARRAY(SELECT jsonb_array_elements_text(v.iss)), updated_at = now()
          FROM unnest(${failed.map((f) => f.id)}::int[], ${failed.map((f) => JSON.stringify(f.issues))}::jsonb[]) AS v(id, iss)
          WHERE import_rows.id = v.id`;
      },
      { timeout: 60_000 },
    );

    imported += done.length;
    stillPending += failed.length;
  }
  return { imported, pending: stillPending };
}

/** Distinct unresolved names with their row counts, for the mapping screen. */
export async function unresolvedNames() {
  const rows = await prisma.$queryRaw<{ code: string; count: bigint }[]>`
    SELECT code, COUNT(*) AS count FROM import_rows, unnest(issues) AS code
    WHERE status = 'pending' AND code LIKE 'unknown:%'
    GROUP BY code ORDER BY COUNT(*) DESC`;
  return rows.map((r) => {
    const [, kind, ...v] = r.code.split(':');
    return {
      kind: kind as NameKind,
      value: v.join(':'),
      count: Number(r.count),
    };
  });
}

/** Map an unknown name (all rows using it) to an entity id, or to empty (null). */
export async function saveMapping(
  kind: NameKind,
  value: string,
  targetId: number | null,
) {
  const key = norm(value);
  await prisma.importMapping.upsert({
    where: { kind_value: { kind, value: key } },
    create: { kind, value: key, targetId },
    update: { targetId },
  });
  return processPending(await rowsWithIssue(`unknown:${kind}:`, key));
}

/** Create a new entity named like the raw value, then re-process its rows. */
export async function createFromValue(
  kind: NameKind,
  value: string,
  parentId: number | null = null,
) {
  const name = value.trim();
  if (kind === 'category')
    await prisma.category.upsert({
      where: { name },
      create: { name, parentId },
      update: {},
    });
  else if (kind === 'project')
    await prisma.project.upsert({
      where: { name },
      create: { name, parentId },
      update: {},
    });
  else if (kind === 'bank')
    await prisma.bank.upsert({ where: { name }, create: { name }, update: {} });
  else if (kind === 'counterparty')
    await prisma.counterparty.upsert({
      where: { name },
      create: { name },
      update: {},
    });
  else
    await prisma.incomeSource.upsert({
      where: { name },
      create: { name },
      update: {},
    });
  return processPending(await rowsWithIssue(`unknown:${kind}:`, norm(value)));
}

async function rowsWithIssue(prefix: string, normalizedValue: string) {
  const rows = await prisma.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT r.id FROM import_rows r, unnest(r.issues) AS code
    WHERE r.status = 'pending' AND code LIKE ${prefix + '%'}
      AND lower(trim(substr(code, ${prefix.length + 1}))) = ${normalizedValue}`;
  return rows.map((r) => r.id);
}

export async function importSummary() {
  const [byStatus, byIssue, bySheet] = await Promise.all([
    prisma.importRow.groupBy({ by: ['status'], _count: true }),
    prisma.$queryRaw<{ type: string; count: bigint }[]>`
      SELECT CASE WHEN code LIKE 'unknown:%' THEN split_part(code, ':', 1) || ':' || split_part(code, ':', 2) ELSE code END AS type,
             COUNT(DISTINCT id) AS count
      FROM import_rows, unnest(issues) AS code WHERE status = 'pending' GROUP BY 1 ORDER BY 2 DESC`,
    prisma.$queryRaw<
      { sheet: string; pending: bigint; imported: bigint; discarded: bigint }[]
    >`
      SELECT sheet, COUNT(*) FILTER (WHERE status='pending') AS pending,
             COUNT(*) FILTER (WHERE status='imported') AS imported,
             COUNT(*) FILTER (WHERE status='discarded') AS discarded,
             MIN(id) AS first
      FROM import_rows GROUP BY sheet ORDER BY MIN(id)`,
  ]);
  const status = Object.fromEntries(
    byStatus.map((s) => [s.status, s._count]),
  ) as Record<string, number>;
  return {
    pending: status.pending ?? 0,
    imported: status.imported ?? 0,
    discarded: status.discarded ?? 0,
    issues: byIssue.map((i) => ({ type: i.type, count: Number(i.count) })),
    sheets: bySheet.map((s) => ({
      sheet: s.sheet,
      pending: Number(s.pending),
      imported: Number(s.imported),
      discarded: Number(s.discarded),
    })),
  };
}
