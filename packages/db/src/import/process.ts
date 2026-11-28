import { randomUUID } from 'node:crypto';
import { prisma, type Prisma } from '../index';
import { stageVehicles } from './vehicles';
import {
  evaluateRow,
  norm,
  splitTags,
  type ImportFile,
  type NameKind,
  type Resolve,
} from './validate';

export { NAME_KINDS, issueLabel, type NameKind } from './validate';

const CHUNK = 1000;

function chunks<T>(list: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Resolver against the DB: dictionary match → saved mapping → unknown (undefined). */
async function dbResolver(): Promise<Resolve<number>> {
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
  const lookup: Record<NameKind, Map<string, number>> = {
    category: m(categories),
    project: m(projects),
    bank: m(banks),
    counterparty: m(counterparties),
    source: m(sources),
  };
  const mappings = new Map(
    mappingRows.map((r) => [`${r.kind}:${r.value}`, r.targetId]),
  );
  return (kind, raw) => {
    const key = norm(raw);
    const direct = lookup[kind].get(key);
    if (direct != null) return direct;
    return mappings.get(`${kind}:${key}`); // number | null (cleared) | undefined (unknown)
  };
}

/** Upload: add the file's dictionary entries and (re)stage its rows. Imported/discarded rows are kept. */
export async function stageImport(file: ImportFile) {
  const d = file.dictionary;
  if (d) {
    const names = (l: string[] = []) => l.map((name) => ({ name }));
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
      prisma.project.createMany({
        data: d.projects ?? [],
        skipDuplicates: true,
      }),
    ]);
  }

  const existing = await prisma.importRow.findMany({
    select: { id: true, sheet: true, rowNumber: true, status: true },
  });
  const byKey = new Map(
    existing.map((r) => [`${r.sheet}\u0000${r.rowNumber}`, r]),
  );
  const fresh: Prisma.ImportRowCreateManyInput[] = [];
  const refresh: { id: number; data: Prisma.ImportRowUpdateInput }[] = [];
  for (const r of file.rows) {
    const data = {
      kind: r.kind,
      sheet: r.sheet,
      rowNumber: r.rowNumber,
      date: r.date ?? null,
      description: r.description ?? null,
      amount: r.amount ?? null,
      coefficient: r.coefficient ?? null,
      category: r.category ?? null,
      counterparty: r.counterparty ?? null,
      bank: r.bank ?? null,
      project: r.project ?? null,
      tags: r.tags ?? null,
      source: r.source ?? null,
      extra: r.extra ?? undefined,
      raw: r.raw ?? {},
    };
    const e = byKey.get(`${r.sheet}\u0000${r.rowNumber}`);
    if (!e) fresh.push(data);
    else if (e.status === 'pending') refresh.push({ id: e.id, data });
  }
  for (const c of chunks(fresh))
    await prisma.importRow.createMany({ data: c, skipDuplicates: true });
  for (const c of chunks(refresh, 200))
    await prisma.$transaction(
      c.map(({ id, data }) => prisma.importRow.update({ where: { id }, data })),
    );

  const vehicles = await stageVehicles(file.vehicles);
  const result = await processPending();
  return {
    ...result,
    vehicles,
    staged: fresh.length,
    refreshed: refresh.length,
    skippedDone: file.rows.length - fresh.length - refresh.length,
  };
}

/** Try to turn pending rows into expenses/incomes. Rows that still have issues stay pending. */
export async function processPending(ids?: number[]) {
  const resolve = await dbResolver();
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

    // Tags are free-form: create missing ones instead of flagging them.
    const newTags = new Set<string>();
    for (const r of rows)
      for (const t of splitTags(r.tags))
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
      const res = evaluateRow(
        {
          ...r,
          extra: r.extra as Record<string, string | null> | null,
          raw: r.raw as Record<string, string | null>,
        },
        resolve,
      );
      if (!res.ok) {
        failed.push({ id: r.id, issues: res.issues });
        continue;
      }
      const id = randomUUID();
      if (res.kind === 'expense') {
        expenses.push({ id, ...res.expense });
        for (const t of res.tags)
          expenseTags.push({ expenseId: id, tagId: tagIds.get(norm(t))! });
        done.push({ id: r.id, expenseId: id, incomeId: null });
      } else {
        incomes.push({ id, ...res.income });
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

/**
 * Run an operator SQL script (decision 0002) in a single transaction, then process staged rows.
 * Uses the simple query protocol so the script may contain many statements.
 */
export async function runSqlImport(sql: string) {
  const { Client } = await import('pg');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
  return processPending();
}
