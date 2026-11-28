/**
 * Plain-SQL import (decision 0002). Pure string generation — no DB access — so the offline
 * converter can produce data/import.sql. The script:
 *   - upserts the dictionary (categories, tags, counterparties, banks, sources, projects)
 *   - stages every row in import_rows; a row already imported or discarded is never overwritten
 * Rows are then validated/imported by processPending() (same review queue as JSON uploads).
 */
import type { ImportFile, ImportRowInput } from './validate';
import { vehiclesSql } from './vehicles';

const lit = (v: string | null | undefined) =>
  v == null ? 'NULL' : `'${v.replace(/\u0000/g, '').replace(/'/g, "''")}'`;
const json = (v: unknown) =>
  v == null ? 'NULL' : `${lit(JSON.stringify(v))}::jsonb`;

const ROW_COLUMNS = [
  'kind',
  'sheet',
  'row_number',
  'date',
  'description',
  'amount',
  'coefficient',
  'category',
  'counterparty',
  'bank',
  'project',
  'tags',
  'source',
  'extra',
  'raw',
  'updated_at',
] as const;
const UPDATABLE = ROW_COLUMNS.filter(
  (c) => !['kind', 'sheet', 'row_number'].includes(c),
);

function rowValues(r: ImportRowInput) {
  return `(${[
    `${lit(r.kind)}::"ImportKind"`,
    lit(r.sheet),
    String(Math.trunc(r.rowNumber)),
    lit(r.date),
    lit(r.description),
    lit(r.amount),
    lit(r.coefficient),
    lit(r.category),
    lit(r.counterparty),
    lit(r.bank),
    lit(r.project),
    lit(r.tags),
    lit(r.source),
    json(r.extra),
    json(r.raw ?? {}),
    'now()',
  ].join(', ')})`;
}

const names = (table: string, list: string[] | undefined) =>
  list?.length
    ? `INSERT INTO ${table} (name) VALUES\n  ${list.map((n) => `(${lit(n)})`).join(',\n  ')}\nON CONFLICT (name) DO NOTHING;`
    : '';

export function toStagingSql(file: ImportFile, batch = 500): string {
  const d = file.dictionary;
  const out: string[] = [
    '-- Home Accounting import (format homeaccounting-import v1). Contains personal data: never commit.',
    '-- Run via POST /api/import (Content-Type: application/sql); executed in one transaction.',
  ];
  if (d) {
    out.push(
      names('categories', d.categories),
      names('tags', d.tags),
      names('counterparties', d.counterparties),
      names('banks', d.banks),
      names('income_sources', d.sources),
    );
    if (d.projects?.length)
      out.push(
        `INSERT INTO projects (name, description) VALUES\n  ${d.projects
          .map((p) => `(${lit(p.name)}, ${lit(p.description)})`)
          .join(',\n  ')}\nON CONFLICT (name) DO NOTHING;`,
      );
  }
  for (let i = 0; i < file.rows.length; i += batch) {
    const chunk = file.rows.slice(i, i + batch);
    out.push(
      `INSERT INTO import_rows (${ROW_COLUMNS.join(', ')}) VALUES\n  ${chunk.map(rowValues).join(',\n  ')}\n` +
        `ON CONFLICT (sheet, row_number) DO UPDATE SET ${UPDATABLE.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}\n` +
        `WHERE import_rows.status = 'pending';`,
    );
  }
  out.push(vehiclesSql(file.vehicles));
  return out.filter(Boolean).join('\n\n') + '\n';
}
