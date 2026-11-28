import ExcelJS from 'exceljs';
import type { ImportDictionary, ImportRowInput } from './validate';
import type { ImportIncident, ImportVehicle } from './vehicles';

/** Raw, un-validated row as found in the spreadsheet. Name fields are untouched text. */
export type ParsedRow = ImportRowInput & {
  raw: Record<string, string | null>;
};

export type ParsedDictionary = ImportDictionary;

export type ParsedWorkbook = {
  dictionary: ParsedDictionary;
  rows: ParsedRow[];
  sheets: { name: string; layout: string; rows: number }[];
};

type Cell = ExcelJS.CellValue;

function text(v: Cell): string | null {
  if (v == null) return null;
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  }
  if (typeof v === 'object') {
    if ('result' in v) return text((v as { result: Cell }).result);
    if ('richText' in v)
      return text(
        (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join(''),
      );
    if ('text' in v) return text((v as { text: string }).text);
    // formula without a cached result, error cells, hyperlinks without text, ...
    return null;
  }
  const s = String(v).trim();
  return s || null;
}

const isDateLike = (v: Cell) => {
  const t = text(v);
  return (
    !!t &&
    (/^\d{4}-\d{2}-\d{2}$/.test(t) || /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(t))
  );
};
const isNumberLike = (v: Cell) => {
  const t = text(v);
  return !!t && !Number.isNaN(Number(t.replace(',', '.').replace(/\s/g, '')));
};

const SKIP = new Set(['dictionary']);

function rowCells(ws: ExcelJS.Worksheet, i: number): Cell[] {
  const values = ws.getRow(i).values as Cell[] | undefined;
  return values ? values.slice(1) : []; // exceljs rows are 1-based
}

function rawRecord(header: (string | null)[], cells: Cell[]) {
  const out: Record<string, string | null> = {};
  const n = Math.max(header.length, cells.length);
  for (let i = 0; i < n; i++) {
    const v = text(cells[i]);
    if (v == null) continue;
    out[header[i] || `col${i + 1}`] = v;
  }
  return out;
}

function parseDictionary(ws: ExcelJS.Worksheet): ParsedDictionary {
  const header = rowCells(ws, 1).map((h) => text(h));
  const col = (name: string) => header.findIndex((h) => h === name);
  const lists: Record<string, string[]> = {};
  const projects: ParsedDictionary['projects'] = [];
  const unique = (name: string) => {
    const c = col(name);
    const seen = new Map<string, string>();
    for (let i = 2; i <= ws.rowCount; i++) {
      const v = c >= 0 ? text(rowCells(ws, i)[c]) : null;
      if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
    }
    return [...seen.values()];
  };
  for (const k of [
    'Категории',
    'Теги',
    'Контрагенты',
    'Банки',
    'Источник доходов',
  ])
    lists[k] = unique(k);
  const pc = col('Проекты');
  const dc = col('Описание проекта');
  const seen = new Set<string>();
  for (let i = 2; i <= ws.rowCount; i++) {
    const cells = rowCells(ws, i);
    const name = pc >= 0 ? text(cells[pc]) : null;
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    projects.push({ name, description: dc >= 0 ? text(cells[dc]) : null });
  }
  return {
    categories: lists['Категории'],
    tags: lists['Теги'],
    projects,
    counterparties: lists['Контрагенты'],
    banks: lists['Банки'],
    sources: lists['Источник доходов'],
  };
}

const EMPTY_FIELDS = {
  date: null,
  description: null,
  amount: null,
  coefficient: null,
  category: null,
  counterparty: null,
  bank: null,
  project: null,
  tags: null,
  source: null,
  extra: null,
} as const;

function parseIncomeSheet(ws: ExcelJS.Worksheet, rows: ParsedRow[]) {
  const header = rowCells(ws, 1).map((h) => text(h));
  const lower = header.map((h) => h?.toLowerCase().trim() ?? '');
  const col = (...names: string[]) => lower.findIndex((h) => names.includes(h));
  const old = ws.name === 'Доходы Олд';
  const c = {
    date: col('w', 'дата'),
    desc: col('описание'),
    source: col('источник', 'контрагент'),
    rub: col('сумма (р)', 'сумма'),
    usd: col('usd'),
    withheld: col('удержано в usd'),
    uzs: col('sum'),
    rateUsd: col('курс цб usd/rub'),
    rateUzs: col('курс sum/rub'),
    taxRate: col('ставка налоговая'),
    paid: col('уплачено?'),
    taxDue: col('налог к уплате'),
    comment: col('комментарий', 'кто в клювике принес'),
    taxable: col('налогооблагаемые'),
  };
  let count = 0;
  for (let i = 2; i <= ws.rowCount; i++) {
    const cells = rowCells(ws, i);
    if (!cells.some((v) => text(v))) continue;
    const at = (k: keyof typeof c) => (c[k] >= 0 ? text(cells[c[k]]) : null);
    // Template rows (only pre-filled formulas such as tax) are not records.
    if (!at('date') && !at('desc') && !at('rub') && !at('usd') && !at('uzs'))
      continue;
    rows.push({
      ...EMPTY_FIELDS,
      kind: 'income',
      sheet: ws.name,
      rowNumber: i,
      date: at('date'),
      description: at('desc'),
      amount: at('rub'),
      source: at('source'),
      extra: {
        usd: at('usd'),
        withheldUsd: at('withheld'),
        uzs: at('uzs'),
        rateUsdRub: at('rateUsd'),
        rateUzsRub: at('rateUzs'),
        taxRate: at('taxRate'),
        taxDue: at('taxDue'),
        taxPaid: at('paid'),
        comment:
          [
            at('comment'),
            old && at('taxable') ? `taxable: ${at('taxable')}` : null,
          ]
            .filter(Boolean)
            .join('; ') || null,
      },
      raw: rawRecord(header, cells),
    });
    count++;
  }
  return count;
}

function parseExpenseSheet(
  ws: ExcelJS.Worksheet,
  rows: ParsedRow[],
): { layout: string; count: number } {
  const first = rowCells(ws, 1);
  let header = first.map((h) => text(h));
  const lower = header.map((h) => h?.toLowerCase().trim() ?? '');
  const col = (...names: string[]) => lower.findIndex((h) => names.includes(h));
  let c = {
    date: col('дата'),
    desc: col('описание'),
    sum: col('сумма', 'стоимость'),
    cat: col('категория'),
    cp: col('контрагент'),
    bank: col('банк'),
    k: col('к-нт', 'коэффициент'),
    proj: col('проект'),
    tags: col('теги'),
  };
  let start = 2;
  let layout = 'header';
  if (c.date < 0 && c.desc > 0 && c.sum > 0) c.date = 0; // "январь 2021": empty date header
  if (
    c.sum < 0 &&
    isDateLike(first[0]) &&
    isNumberLike(first[3]) &&
    !isNumberLike(first[2])
  ) {
    // 2014–2015 sheets without a header row: дата | описание | категория | сумма | теги
    c = {
      date: 0,
      desc: 1,
      cat: 2,
      sum: 3,
      tags: 4,
      cp: -1,
      bank: -1,
      k: -1,
      proj: -1,
    };
    header = ['дата', 'описание', 'категория', 'сумма', 'теги'];
    start = 1;
    layout = 'headerless';
  }
  const known = c.sum >= 0 && c.desc >= 0 && c.date >= 0;
  if (!known) layout = 'unknown';
  let count = 0;
  let lastDate: string | null = null;
  for (let i = start; i <= ws.rowCount; i++) {
    const cells = rowCells(ws, i);
    if (!cells.some((v) => text(v))) continue;
    const at = (k: keyof typeof c) =>
      known && c[k] >= 0 ? text(cells[c[k]]) : null;
    // Template rows (only a pre-filled coefficient/formula) are not records.
    if (known && !at('date') && !at('desc') && !at('sum')) continue;
    // Old sheets write the date only on the first row of a day: inherit it from the row above.
    let date = at('date');
    let dateInherited = false;
    if (date) lastDate = date;
    else if (known && lastDate && (at('desc') || at('sum'))) {
      date = lastDate;
      dateInherited = true;
    }
    rows.push({
      ...EMPTY_FIELDS,
      kind: 'expense',
      sheet: ws.name,
      rowNumber: i,
      date,
      description: at('desc'),
      amount: at('sum'),
      coefficient: at('k'),
      category: at('cat'),
      counterparty: at('cp'),
      bank: at('bank'),
      project: at('proj'),
      tags: at('tags'),
      extra: !known
        ? { layout: 'unknown' }
        : dateInherited
          ? { dateInherited: 'true' }
          : null,
      raw: rawRecord(header, cells),
    });
    count++;
  }
  return { layout, count };
}

export async function parseWorkbook(
  data: ArrayBuffer | Buffer,
): Promise<ParsedWorkbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const dictSheet = wb.getWorksheet('dictionary');
  const dictionary = dictSheet
    ? parseDictionary(dictSheet)
    : {
        categories: [],
        tags: [],
        projects: [],
        counterparties: [],
        banks: [],
        sources: [],
      };
  const rows: ParsedRow[] = [];
  const sheets: ParsedWorkbook['sheets'] = [];
  for (const ws of wb.worksheets) {
    if (SKIP.has(ws.name)) continue;
    if (ws.name === 'Доходы' || ws.name === 'Доходы Олд') {
      sheets.push({
        name: ws.name,
        layout: 'income',
        rows: parseIncomeSheet(ws, rows),
      });
    } else {
      const r = parseExpenseSheet(ws, rows);
      sheets.push({ name: ws.name, layout: r.layout, rows: r.count });
    }
  }
  return { dictionary, rows, sheets };
}

// ---------- Auto.xlsx (ADR 0003) ----------

/** Service sheets of Auto.xlsx → vehicles. Fuel sheets are intentionally not imported. */
const AUTO_SHEETS: {
  sheet: string;
  name: string;
  kind: 'car' | 'moto';
  model: string;
  archived: boolean;
}[] = [
  {
    sheet: 'Обслуживание МПС',
    name: 'Pajero Sport',
    kind: 'car',
    model: 'Mitsubishi Pajero Sport',
    archived: false,
  },
  {
    sheet: 'Chevrolet Aveo',
    name: 'Chevrolet Aveo',
    kind: 'car',
    model: 'Chevrolet Aveo',
    archived: false,
  },
  {
    sheet: 'CFMOTO 250NK',
    name: 'CFMOTO 250NK',
    kind: 'moto',
    model: 'CFMOTO 250NK',
    archived: false,
  },
  {
    sheet: 'Обслуживание Astra',
    name: 'Opel Astra',
    kind: 'car',
    model: 'Opel Astra',
    archived: true,
  },
  {
    sheet: 'Обслуживание Бандита',
    name: 'Bandit',
    kind: 'moto',
    model: 'Bandit',
    archived: true,
  },
  {
    sheet: 'Обслуживание Duster',
    name: 'Renault Duster',
    kind: 'car',
    model: 'Renault Duster',
    archived: true,
  },
  {
    sheet: 'Обслуживание',
    name: 'Renault Sandero',
    kind: 'car',
    model: 'Renault Sandero',
    archived: true,
  },
];

/** Fuel sheets (not imported as data) hold some vehicle details in their report blocks. */
const AUTO_FUEL_SHEETS: Record<string, string> = {
  'Pajero Sport': 'Дизель МПС',
  'Opel Astra': 'Топливо Astra',
  Bandit: 'Бандит Топливо',
  'Renault Duster': 'Бензин Duster',
  'Renault Sandero': 'Бензин',
};

const PURCHASE_LABELS = ['сумма за покупку авто:', 'сумма за покупку:'];
const CURRENT_LABELS = ['текущая цена:'];

/** Value right of a "Label:" cell anywhere on the sheet (the sheets' report blocks). */
function reportValue(ws: ExcelJS.Worksheet, labels: string[]): string | null {
  for (let i = 1; i <= Math.min(ws.rowCount, 60); i++) {
    const cells = rowCells(ws, i);
    for (let c = 0; c < cells.length; c++) {
      const t = text(cells[c])?.toLowerCase();
      if (t && labels.includes(t)) {
        for (let k = c + 1; k < cells.length; k++) {
          const v = text(cells[k]);
          if (v != null) return v;
        }
      }
    }
  }
  return null;
}

/** "VIN: XXXXXXXXXXXXXXXXX" written somewhere in a sheet's report block. */
function findVin(ws: ExcelJS.Worksheet): string | null {
  for (let i = 1; i <= Math.min(ws.rowCount, 60); i++)
    for (const cell of rowCells(ws, i)) {
      const m = text(cell)?.match(/VIN[:\s]+([A-HJ-NPR-Z0-9]{17})/i);
      if (m) return m[1].toUpperCase();
    }
  return null;
}

export async function parseAutoWorkbook(
  data: ArrayBuffer | Buffer,
): Promise<ImportVehicle[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const info = wb.getWorksheet('Общая информация об авто');
  const infoValue = (label: string) => {
    if (!info) return null;
    for (let i = 1; i <= info.rowCount; i++) {
      const cells = rowCells(info, i);
      if (text(cells[0])?.toLowerCase() === label) return text(cells[1]);
    }
    return null;
  };

  const vehicles: ImportVehicle[] = [];
  for (const v of AUTO_SHEETS) {
    const ws = wb.getWorksheet(v.sheet);
    if (!ws) continue;
    const header = rowCells(ws, 1).map((h) => text(h)?.toLowerCase() ?? '');
    const col = (name: string) => header.indexOf(name);
    const c = {
      date: col('дата'),
      mileage: col('пробег'),
      title: col('описание работ'),
      parts: col('цена деталей'),
      labor: col('цена работ'),
      total: col('итоговая сумма'),
      cp: col('контрагент'),
      comment: col('комментарий'),
    };
    const incidents: ImportIncident[] = [];
    for (let i = 2; i <= ws.rowCount; i++) {
      const cells = rowCells(ws, i);
      const at = (k: keyof typeof c) => (c[k] >= 0 ? text(cells[c[k]]) : null);
      if (!at('date') && !at('title')) continue;
      incidents.push({
        // rows without a date are the sheet's to-do list → planned incidents
        date: at('date'),
        mileage: at('mileage'),
        title: at('title') ?? '',
        partsCost: at('parts'),
        laborCost: at('labor'),
        total: at('total'),
        counterparty: at('cp'),
        comment: at('comment'),
        sourceSheet: `Auto.xlsx/${v.sheet}`,
        sourceRow: i,
      });
    }
    const sandero = v.name === 'Renault Sandero';
    // odometer at purchase sits in the vehicle's fuel sheet report block
    const fuel = AUTO_FUEL_SHEETS[v.name]
      ? wb.getWorksheet(AUTO_FUEL_SHEETS[v.name])
      : undefined;
    const purchaseMileage = fuel
      ? reportValue(fuel, ['пробег на момент приобретения:'])
      : null;
    vehicles.push({
      name: v.name,
      kind: v.kind,
      model: sandero ? (infoValue('модель') ?? v.model) : v.model,
      vin: sandero ? infoValue('vim код') : findVin(ws),
      color: sandero ? infoValue('цвет') : null,
      purchasePrice: reportValue(ws, PURCHASE_LABELS),
      currentPrice: reportValue(ws, CURRENT_LABELS),
      purchaseMileage,
      options: sandero ? infoValue('опции и компоненты') : null,
      archived: v.archived,
      incidents,
    });
  }
  return vehicles;
}
