/**
 * One-off import of historical data from the local Траты_Доходы.xlsx (never committed: public repo).
 *
 *   DATABASE_URL=... npm run db:import -- ./Траты_Доходы.xlsx [--dry-run]
 *
 * Imports: projects + descriptions and counterparties (dictionary sheet), every monthly
 * expense sheet with the "дата | описание | сумма | категория | контрагент | банк | К-нт | проект" header,
 * and the "Доходы" sheet. Re-running is safe only on an empty transactions table (it refuses otherwise).
 */
import ExcelJS from 'exceljs';
import { prisma } from '../src/index.ts';

const [file, ...flags] = process.argv.slice(2);
const dryRun = flags.includes('--dry-run');
if (!file) throw new Error('usage: import-xlsx <file.xlsx> [--dry-run]');

type Cell = ExcelJS.CellValue;
const text = (v: Cell): string | null => {
  if (v == null) return null;
  if (typeof v === 'object' && 'result' in (v as object))
    return text((v as { result: Cell }).result);
  if (typeof v === 'object' && 'richText' in (v as object))
    return (v as ExcelJS.CellRichTextValue).richText
      .map((t) => t.text)
      .join('');
  const s = String(v).trim();
  return s || null;
};
const num = (v: Cell): number | null => {
  const t =
    typeof v === 'object' && v && 'result' in v
      ? (v as { result: Cell }).result
      : v;
  const n =
    typeof t === 'number'
      ? t
      : Number(
          String(t ?? '')
            .replace(',', '.')
            .replace(/\s/g, ''),
        );
  return t == null || t === '' || Number.isNaN(n) ? null : n;
};
const date = (v: Cell): Date | null => {
  if (v instanceof Date)
    return new Date(
      Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()),
    );
  const m = text(v)?.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null;
};

function cache<T extends { id: number; name: string }>(
  rows: T[],
  create: (name: string) => Promise<T>,
) {
  const map = new Map(rows.map((r) => [r.name.toLowerCase(), r.id]));
  return async (name: string | null) => {
    if (!name) return null;
    const k = name.toLowerCase();
    if (!map.has(k)) map.set(k, dryRun ? -1 : (await create(name)).id);
    return map.get(k)!;
  };
}

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);

if (
  !dryRun &&
  ((await prisma.expense.count()) > 0 || (await prisma.income.count()) > 0)
) {
  throw new Error('expenses/incomes are not empty — refusing to import twice');
}

const categoryId = cache(await prisma.category.findMany(), (name) =>
  prisma.category.create({ data: { name } }),
);
const bankId = cache(await prisma.bank.findMany(), (name) =>
  prisma.bank.create({ data: { name } }),
);
const counterpartyId = cache(await prisma.counterparty.findMany(), (name) =>
  prisma.counterparty.create({ data: { name } }),
);
const projectId = cache(await prisma.project.findMany(), (name) =>
  prisma.project.create({ data: { name } }),
);
const sourceId = cache(await prisma.incomeSource.findMany(), (name) =>
  prisma.incomeSource.create({ data: { name } }),
);

// dictionary sheet: projects (+ descriptions) and counterparties
const dict = wb.getWorksheet('dictionary');
if (dict) {
  const header = (dict.getRow(1).values as Cell[]).map(text);
  const col = (h: string) => header.indexOf(h);
  for (let i = 2; i <= dict.rowCount; i++) {
    const v = dict.getRow(i).values as Cell[];
    await projectId(text(v[col('Проекты')]));
    await counterpartyId(text(v[col('Контрагенты')]));
  }
}

const tagId = cache(await prisma.tag.findMany(), (name) =>
  prisma.tag.create({ data: { name } }),
);

let expenses = 0,
  skipped = 0;
for (const ws of wb.worksheets) {
  if (
    ws.name === 'Доходы' ||
    ws.name === 'Доходы Олд' ||
    ws.name === 'dictionary'
  )
    continue;
  const first = (ws.getRow(1).values as Cell[]) ?? [];
  const header = first.map((h) => text(h)?.toLowerCase() ?? '');
  const idx = (...names: string[]) =>
    header.findIndex((h) => names.includes(h));
  let c = {
    date: idx('дата'),
    desc: idx('описание'),
    sum: idx('сумма', 'стоимость'),
    cat: idx('категория'),
    cp: idx('контрагент'),
    bank: idx('банк'),
    k: idx('к-нт', 'коэффициент'),
    proj: idx('проект'),
    tags: idx('теги'),
  };
  let startRow = 2;
  if (c.date < 0 && c.desc > 0 && c.sum > 0) c.date = 1; // "январь 2021": empty date header
  if (
    c.sum < 0 &&
    date(first[1]) &&
    num(first[4]) != null &&
    num(first[3]) == null
  ) {
    // 2014–2015 sheets without a header row: дата | описание | категория | сумма | теги
    c = {
      date: 1,
      desc: 2,
      cat: 3,
      sum: 4,
      tags: 5,
      cp: -1,
      bank: -1,
      k: -1,
      proj: -1,
    };
    startRow = 1;
  }
  if (c.sum < 0 || c.desc < 0) {
    console.log(`${ws.name}: skipped sheet (unknown layout)`);
    continue;
  }
  const rows: {
    data: Parameters<typeof prisma.expense.create>[0]['data'] & {
      amount: number;
    };
    tags: number[];
  }[] = [];
  for (let i = startRow; i <= ws.rowCount; i++) {
    const v = ws.getRow(i).values as Cell[];
    if (!v || !v.length) continue;
    const d = date(v[c.date]),
      amount = num(v[c.sum]);
    if (!d || amount == null) {
      if (v.some((x) => text(x))) skipped++;
      continue;
    }
    const tags: number[] = [];
    for (const t of c.tags >= 0 ? (text(v[c.tags]) ?? '').split(/[,;]/) : []) {
      const id = await tagId(t.trim() || null);
      if (id != null && !tags.includes(id)) tags.push(id);
    }
    rows.push({
      tags,
      data: {
        date: d,
        description: text(v[c.desc]) ?? '',
        amount,
        coefficient: c.k >= 0 ? (num(v[c.k]) ?? 1) : 1,
        categoryId: c.cat >= 0 ? await categoryId(text(v[c.cat])) : null,
        counterpartyId: c.cp >= 0 ? await counterpartyId(text(v[c.cp])) : null,
        bankId: c.bank >= 0 ? await bankId(text(v[c.bank])) : null,
        projectId: c.proj >= 0 ? await projectId(text(v[c.proj])) : null,
      },
    });
  }
  if (!dryRun && rows.length) {
    const created = await prisma.expense.createManyAndReturn({
      data: rows.map((r) => r.data) as never,
      select: { id: true },
    });
    const links = created.flatMap((e, i) =>
      rows[i].tags.map((tagId) => ({ expenseId: e.id, tagId })),
    );
    if (links.length) await prisma.expenseTag.createMany({ data: links });
  }
  expenses += rows.length;
  console.log(`${ws.name}: ${rows.length} expenses`);
}

let incomes = 0;
const inc = wb.getWorksheet('Доходы');
if (inc) {
  const header = (inc.getRow(1).values as Cell[]).map(
    (h) => text(h)?.toLowerCase() ?? '',
  );
  const col = (h: string) => header.indexOf(h);
  const batch = [];
  for (let i = 2; i <= inc.rowCount; i++) {
    const v = inc.getRow(i).values as Cell[];
    const d = date(v[col('w')]);
    if (!d) continue;
    const at = (h: string) => (col(h) >= 0 ? num(v[col(h)]) : null);
    batch.push({
      date: d,
      description: text(v[col('описание')]) ?? '',
      sourceId: await sourceId(text(v[col('источник')])),
      amountRub: at('сумма (р)'),
      amountUsd: at('usd'),
      withheldUsd: at('удержано в usd'),
      amountUzs: at('sum'),
      rateUsdRub: at('курс цб usd/rub'),
      rateUzsRub: at('курс sum/rub'),
      taxRate: at('ставка налоговая'),
      taxDue: at('налог к уплате'),
      taxPaid: ['да', 'yes', 'true', '1'].includes(
        text(v[col('уплачено?')])?.toLowerCase() ?? '',
      ),
      comment: col('комментарий') >= 0 ? text(v[col('комментарий')]) : null,
    });
  }
  if (!dryRun && batch.length) await prisma.income.createMany({ data: batch });
  incomes = batch.length;
}

// Imported projects: "created" = date of their first expense, so the
// freshness sort in reports reflects real history rather than import time.
if (!dryRun) {
  await prisma.$executeRaw`
    UPDATE projects p SET created_at = e.first
    FROM (SELECT project_id, MIN(date) AS first FROM expenses WHERE project_id IS NOT NULL GROUP BY project_id) e
    WHERE e.project_id = p.id`;
}

console.log(
  `${dryRun ? '[dry-run] ' : ''}expenses: ${expenses}, incomes: ${incomes}, skipped rows: ${skipped}`,
);
await prisma.$disconnect();
