/**
 * Pure row validation shared by the server import (resolves names to DB ids) and the
 * offline xlsx → JSON converter (resolves names against the dictionary only). No DB access here.
 */

/** Name fields that must resolve to a dictionary entity. */
export const NAME_KINDS = [
  'category',
  'project',
  'bank',
  'counterparty',
  'source',
] as const;
export type NameKind = (typeof NAME_KINDS)[number];

/** One source row, raw text as in the spreadsheet. */
export type ImportRowInput = {
  kind: 'expense' | 'income';
  sheet: string;
  rowNumber: number;
  date: string | null;
  description: string | null;
  amount: string | null;
  coefficient?: string | null;
  category?: string | null;
  counterparty?: string | null;
  bank?: string | null;
  project?: string | null;
  tags?: string | null;
  source?: string | null;
  /** income: usd, withheldUsd, uzs, rateUsdRub, rateUzsRub, taxRate, taxDue, taxPaid, comment; expense: layout, dateInherited */
  extra?: Record<string, string | null> | null;
  raw?: Record<string, string | null>;
  /** informational: problems found when the file was produced */
  issues?: string[];
};

export type ImportDictionary = {
  categories: string[];
  tags: string[];
  projects: { name: string; description: string | null }[];
  counterparties: string[];
  banks: string[];
  sources: string[];
};

/** The JSON file accepted by /import and the dev seed. */
export type ImportFile = {
  format: 'homeaccounting-import';
  version: 1;
  dictionary?: ImportDictionary;
  rows: ImportRowInput[];
  /** ADR 0003 — see ./vehicles.ts */
  vehicles?: import('./vehicles').ImportVehicle[];
};

/*
 * Issue codes:
 *   unknown:<kind>:<raw value>   name not in dictionary and not mapped
 *   missing:category | missing:amount | missing:date
 *   invalid:date | invalid:amount | invalid:coefficient | invalid:<income field> | range:date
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

export const norm = (s: string) => s.trim().toLowerCase();

export function parseDate(s: string | null | undefined): {
  date?: Date;
  issue?: string;
} {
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

/** null = empty, undefined = not a number */
export function parseNumber(
  s: string | null | undefined,
): number | null | undefined {
  if (s == null || s === '') return null;
  const n = Number(String(s).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

export const splitTags = (s: string | null | undefined) => [
  ...new Set(
    (s ?? '')
      .split(/[,;]/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];

/** Resolves a raw name to an id; returns undefined when the name is unknown (an issue is recorded). */
export type Resolve<Id> = (
  kind: NameKind,
  raw: string,
) => Id | null | undefined;

export type Evaluated<Id> =
  | { ok: false; issues: string[] }
  | {
      ok: true;
      kind: 'expense';
      expense: {
        date: Date;
        description: string;
        amount: number;
        coefficient: number;
        categoryId: Id | null;
        projectId: Id | null;
        bankId: Id | null;
        counterpartyId: Id | null;
      };
      tags: string[];
    }
  | {
      ok: true;
      kind: 'income';
      income: {
        date: Date;
        description: string;
        sourceId: Id | null;
        currency: 'RUB' | 'USD' | 'UZS';
        amountRub: number | null;
        amountUsd: number | null;
        amountUzs: number | null;
        withheldUsd: number | null;
        rateUsdRub: number | null;
        rateUzsRub: number | null;
        taxRate: number | null;
        taxDue: number | null;
        taxPaid: boolean;
        comment: string | null;
      };
    };

/** Validate one row. Every problem is reported (not just the first) so it can be fixed in one go. */
export function evaluateRow<Id>(
  r: ImportRowInput,
  resolve: Resolve<Id>,
): Evaluated<Id> {
  const issues: string[] = [];
  const extra = r.extra ?? {};
  const name = (kind: NameKind, raw: string | null | undefined): Id | null => {
    if (!raw || !raw.trim()) return null;
    const id = resolve(kind, raw);
    if (id === undefined) {
      issues.push(`unknown:${kind}:${raw.trim()}`);
      return null;
    }
    return id;
  };
  const unknownLayout = extra.layout === 'unknown' && !r.date && !r.amount;
  if (unknownLayout) issues.push('layout:unknown');
  const { date, issue: dateIssue } = parseDate(r.date);
  if (dateIssue && !unknownLayout) issues.push(dateIssue);

  if (r.kind === 'expense') {
    const amount = parseNumber(r.amount);
    if (amount === null && !unknownLayout) issues.push('missing:amount');
    if (amount === undefined) issues.push('invalid:amount');
    const coefficient = parseNumber(r.coefficient);
    if (
      coefficient === undefined ||
      (coefficient != null && (coefficient < 0 || coefficient > 1))
    )
      issues.push('invalid:coefficient');
    const categoryId = name('category', r.category);
    if (!r.category?.trim() && !unknownLayout) issues.push('missing:category');
    const projectId = name('project', r.project);
    const bankId = name('bank', r.bank);
    const counterpartyId = name('counterparty', r.counterparty);
    if (issues.length) return { ok: false, issues };
    return {
      ok: true,
      kind: 'expense',
      expense: {
        date: date!,
        description: r.description ?? '',
        amount: amount!,
        coefficient: coefficient ?? 1,
        categoryId,
        projectId,
        bankId,
        counterpartyId,
      },
      tags: splitTags(r.tags),
    };
  }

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
  const sourceId = name('source', r.source);
  const rest = {
    withheldUsd: num(extra.withheldUsd, 'withheld'),
    rateUsdRub: num(extra.rateUsdRub, 'rate'),
    rateUzsRub: num(extra.rateUzsRub, 'rate'),
    taxRate: num(extra.taxRate, 'tax rate'),
    taxDue: num(extra.taxDue, 'tax due'),
  };
  if (issues.length) return { ok: false, issues: [...new Set(issues)] };
  return {
    ok: true,
    kind: 'income',
    income: {
      date: date!,
      description: r.description ?? '',
      sourceId,
      // received in a foreign currency if a foreign amount is present (amountRub = its ruble value)
      currency: amountUsd != null ? 'USD' : amountUzs != null ? 'UZS' : 'RUB',
      amountRub,
      amountUsd,
      amountUzs,
      ...rest,
      taxPaid: ['1', 'да', 'yes', 'true'].includes(norm(extra.taxPaid ?? '')),
      comment: extra.comment ?? null,
    },
  };
}

/** Light structural check of an uploaded file; throws a readable error. */
export function readImportFile(data: unknown): ImportFile {
  const f = data as Partial<ImportFile>;
  if (!f || typeof f !== 'object' || f.format !== 'homeaccounting-import')
    throw new Error(
      'Not a Home Accounting import file (expected "format": "homeaccounting-import")',
    );
  if (f.version !== 1)
    throw new Error(`Unsupported import file version ${String(f.version)}`);
  if (!Array.isArray(f.rows)) throw new Error('"rows" must be an array');
  if (f.vehicles !== undefined && !Array.isArray(f.vehicles))
    throw new Error('"vehicles" must be an array');
  f.vehicles?.forEach((v, i) => {
    if (!v?.name || !Array.isArray(v.incidents))
      throw new Error(`vehicles[${i}]: "name" and "incidents" are required`);
  });
  f.rows.forEach((r, i) => {
    if (!r || (r.kind !== 'expense' && r.kind !== 'income'))
      throw new Error(`rows[${i}]: "kind" must be "expense" or "income"`);
    if (typeof r.sheet !== 'string' || !Number.isInteger(r.rowNumber))
      throw new Error(
        `rows[${i}]: "sheet" (string) and "rowNumber" (integer) are required`,
      );
  });
  return f as ImportFile;
}
