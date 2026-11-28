/**
 * Convert the household spreadsheet into import JSON (run locally; the outputs are git-ignored).
 *
 *   npm run data:convert                       # ./Траты_Доходы.xlsx → ./data/
 *   npm run data:convert -- file.xlsx out-dir
 *
 * Writes two files in the same format (upload either one at /import):
 *   import.json    dictionary + every row that is valid against the dictionary
 *   unsorted.json  rows with problems, each with its "issues" — fix them by hand (or map names
 *                  in the app after uploading) before/after importing
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseWorkbook } from '../src/import/xlsx.ts';
import {
  evaluateRow,
  norm,
  type ImportFile,
  type NameKind,
  type Resolve,
} from '../src/import/validate.ts';

const root = resolve(import.meta.dirname, '../../..');
const input = resolve(root, process.argv[2] ?? 'Траты_Доходы.xlsx');
const outDir = resolve(root, process.argv[3] ?? 'data');

const wb = await parseWorkbook(await readFile(input));
const d = wb.dictionary;

// Offline: a name is valid if it is in the spreadsheet's own dictionary sheet.
const known: Record<NameKind, Set<string>> = {
  category: new Set(d.categories.map(norm)),
  project: new Set(d.projects.map((p) => norm(p.name))),
  bank: new Set(d.banks.map(norm)),
  counterparty: new Set(d.counterparties.map(norm)),
  source: new Set(d.sources.map(norm)),
};
const resolveOffline: Resolve<string> = (kind, raw) =>
  known[kind].has(norm(raw)) ? raw : undefined;

const ok: ImportFile['rows'] = [];
const unsorted: ImportFile['rows'] = [];
const issueCount = new Map<string, number>();
for (const row of wb.rows) {
  const res = evaluateRow(row, resolveOffline);
  if (res.ok) ok.push(row);
  else {
    unsorted.push({ ...row, issues: res.issues });
    for (const i of res.issues) {
      const type = i.startsWith('unknown:')
        ? i.split(':').slice(0, 2).join(':')
        : i;
      issueCount.set(type, (issueCount.get(type) ?? 0) + 1);
    }
  }
}

const file = (rows: ImportFile['rows']): ImportFile => ({
  format: 'homeaccounting-import',
  version: 1,
  dictionary: d,
  rows,
});
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'import.json'), JSON.stringify(file(ok), null, 1));
await writeFile(
  join(outDir, 'unsorted.json'),
  JSON.stringify(file(unsorted), null, 1),
);

console.log(`read ${wb.rows.length} rows from ${wb.sheets.length} sheets`);
console.log(`→ ${join(outDir, 'import.json')}: ${ok.length} valid rows`);
console.log(
  `→ ${join(outDir, 'unsorted.json')}: ${unsorted.length} rows with problems`,
);
for (const [k, v] of [...issueCount].sort((a, b) => b[1] - a[1]))
  console.log(`   ${String(v).padStart(6)}  ${k}`);
