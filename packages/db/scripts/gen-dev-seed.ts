/**
 * Generates the committed, SYNTHETIC dev seed (packages/db/seed/dev.json).
 * No real data: names come from the public dictionary seed plus made-up projects;
 * amounts and descriptions are random (fixed PRNG seed → reproducible output).
 *
 *   npm run gen:dev-seed -w @homeaccounting/db
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ImportFile, ImportRowInput } from '../src/import/validate.ts';
import type { ImportVehicle } from '../src/import/vehicles.ts';

let s = 20261128;
const rnd = () => (s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const between = (lo: number, hi: number) => Math.round(lo + rnd() * (hi - lo));
const iso = (d: Date) => d.toISOString().slice(0, 10);

// Category → [description, counterparty, amount range]
const SPEND: Record<string, [string[], string[], [number, number], number]> = {
  'еда домой': [
    ['продукты', 'овощи и фрукты', 'молоко, хлеб', 'закупка на неделю'],
    ['пятёра', 'магнит', 'ашан', 'вкусвилл', 'перекресток'],
    [300, 6000],
    14,
  ],
  кафе: [
    ['обед', 'кофе', 'ужин с друзьями', 'завтрак'],
    ['неизвестный'],
    [250, 4500],
    6,
  ],
  'еда работа': [['обед на работе', 'кофе'], ['неизвестный'], [200, 900], 8],
  такси: [['такси домой', 'такси в аэропорт'], ['yandex.taxi'], [250, 2500], 4],
  топливо: [['заправка'], ['роснефть', 'yandex.fuel'], [1500, 4500], 3],
  быт: [
    ['бытовая химия', 'лампочки', 'посуда', 'инструмент'],
    ['ozon', 'wildberries', 'леманапро', 'yandex.market'],
    [200, 8000],
    4,
  ],
  связь: [['мобильная связь', 'интернет'], ['beeline', 'yota'], [400, 900], 2],
  коммуналка: [
    ['коммунальные платежи', 'электричество'],
    ['государство'],
    [3000, 9000],
    1,
  ],
  'цифровые сервисы': [
    ['подписка на музыку', 'облачное хранилище'],
    ['yandex.market'],
    [199, 799],
    2,
  ],
  'красота и здоровье': [['стрижка', 'аптека'], ['eapteka'], [300, 3000], 2],
  авто: [
    ['мойка', 'шиномонтаж', 'запчасти'],
    ['автодок', 'авито'],
    [500, 12000],
    1,
  ],
  выходы: [['кино', 'концерт', 'музей'], ['yandex.afisha'], [600, 5000], 1],
};
const BANKS = ['TBank', 'yandex', 'Ozon', 'Наличка', 'AlfaBank'];
const PROJECTS = [
  { name: 'Ремонт кухни', description: 'фартук, столешница, техника' },
  { name: 'Кухня: техника', description: null, parent: 'Ремонт кухни' },
  { name: 'Кухня: мебель', description: null, parent: 'Ремонт кухни' },
  { name: 'Отпуск 2025', description: 'море, 10 дней', finished: true },
  { name: 'Дача', description: 'забор, грядки, полив' },
];
const PROJECT_SPEND: Record<string, [string, string, [number, number]][]> = {
  'Кухня: техника': [
    ['духовой шкаф', 'быт', [25000, 60000]],
    ['вытяжка', 'быт', [8000, 20000]],
  ],
  'Кухня: мебель': [
    ['столешница', 'быт', [15000, 40000]],
    ['фурнитура', 'быт', [1000, 6000]],
  ],
  'Ремонт кухни': [
    ['плитка и клей', 'быт', [5000, 25000]],
    ['работа мастера', 'быт', [10000, 30000]],
  ],
  'Отпуск 2025': [
    ['билеты', 'путешествия', [20000, 45000]],
    ['отель', 'путешествия', [30000, 70000]],
    ['экскурсия', 'путешествия', [2000, 8000]],
  ],
  Дача: [
    ['саженцы', 'быт', [500, 4000]],
    ['шланг и насос', 'быт', [1500, 9000]],
  ],
};

const rows: ImportRowInput[] = [];
const push = (sheet: string, r: Omit<ImportRowInput, 'sheet' | 'rowNumber'>) =>
  rows.push({
    sheet,
    rowNumber: rows.filter((x) => x.sheet === sheet).length + 2,
    ...r,
  });

const start = new Date(Date.UTC(2025, 0, 1));
const end = new Date(Date.UTC(2026, 10, 28));
for (
  let m = new Date(start);
  m <= end;
  m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))
) {
  const sheet = `${m.getUTCFullYear()}.${String(m.getUTCMonth() + 1).padStart(2, '0')}`;
  const days = new Date(
    Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const dayOf = () => {
    const d = new Date(
      Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), between(1, days)),
    );
    return d > end ? end : d;
  };
  for (const [category, [descs, cps, [lo, hi], perMonth]] of Object.entries(
    SPEND,
  ))
    for (let i = 0; i < perMonth; i++)
      push(sheet, {
        kind: 'expense',
        date: iso(dayOf()),
        description: pick(descs),
        amount: String(between(lo, hi)),
        coefficient: category === 'еда работа' && rnd() < 0.3 ? '0.5' : '1',
        category,
        counterparty: pick(cps),
        bank: pick(BANKS),
      });
  // project spending in some months
  const active =
    m < new Date(Date.UTC(2025, 3, 1))
      ? ['Отпуск 2025']
      : m > new Date(Date.UTC(2026, 3, 1))
        ? ['Кухня: техника', 'Кухня: мебель', 'Ремонт кухни', 'Дача']
        : ['Дача'];
  for (const p of active)
    for (let i = 0; i < between(1, 3); i++) {
      const [desc, category, [lo, hi]] = pick(PROJECT_SPEND[p]);
      push(sheet, {
        kind: 'expense',
        date: iso(dayOf()),
        description: desc,
        amount: String(between(lo, hi)),
        category,
        project: p,
        bank: pick(BANKS),
      });
    }
  push('Доходы', {
    kind: 'income',
    date: iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 5))),
    description: 'зарплата',
    amount: String(between(180000, 220000)),
    source: 'tbank',
  });
  push('Доходы', {
    kind: 'income',
    date: iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 20))),
    description: 'кешбэк',
    amount: String(between(800, 3500)),
    source: 'tbank',
  });
  if (m.getUTCMonth() % 3 === 0) {
    // synthetic foreign-currency income: USD with rate and tax
    const usd = between(800, 1500);
    const rate = (75 + rnd() * 15).toFixed(2);
    push('Доходы', {
      kind: 'income',
      date: iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 15))),
      description: 'фриланс',
      amount: (usd * Number(rate)).toFixed(2),
      source: 'Инвестиции',
      extra: { usd: String(usd), rateUsdRub: rate, taxRate: '6' },
    });
  }
}

// Deliberately broken rows → exercise the review queue and the mapping screen.
const bad: Omit<ImportRowInput, 'sheet' | 'rowNumber'>[] = [
  ...Array.from({ length: 6 }, () => ({
    kind: 'expense' as const,
    date: '2025-03-1' + between(0, 9),
    description: 'продукты',
    amount: String(between(300, 2000)),
    category: 'продукты',
    bank: 'TBank',
  })),
  ...Array.from({ length: 4 }, () => ({
    kind: 'expense' as const,
    date: '2025-04-0' + between(1, 9),
    description: 'обед',
    amount: String(between(300, 900)),
    category: 'кафе',
    bank: 'сбер',
  })),
  ...Array.from({ length: 3 }, () => ({
    kind: 'expense' as const,
    date: '2025-05-1' + between(0, 9),
    description: 'краска',
    amount: String(between(1000, 5000)),
    category: 'быт',
    project: 'старый ремонт',
  })),
  {
    kind: 'expense',
    date: '31.02.2025',
    description: 'бензин',
    amount: '2500',
    category: 'топливо',
  },
  {
    kind: 'expense',
    date: '2025-06-12',
    description: 'подарок',
    amount: null,
    category: 'соц обязательства',
  },
  {
    kind: 'expense',
    date: '2025-06-13',
    description: 'что-то',
    amount: '450',
    category: null,
  },
  {
    kind: 'expense',
    date: '2025-06-14',
    description: 'кофе',
    amount: '250',
    category: 'кафе',
    coefficient: '3',
  },
  {
    kind: 'income',
    date: '2025-07-01',
    description: 'продажа велосипеда',
    amount: '15000',
    source: 'авито',
  },
  {
    kind: 'expense',
    date: null,
    description: null,
    amount: null,
    extra: { layout: 'unknown' },
    raw: { col1: 'план на месяц', col2: '50000' },
  },
];
for (const b of bad) push('старый лист', b);
for (const r of rows)
  r.raw ??= Object.fromEntries(
    Object.entries(r)
      .filter(
        ([k, v]) =>
          v != null &&
          !['kind', 'sheet', 'rowNumber', 'raw', 'extra'].includes(k),
      )
      .map(([k, v]) => [k, String(v)]),
  );

// Synthetic vehicles (ADR 0003): dated service history + planned items.
const SERVICE = [
  ['замена масла и фильтров', 2500, 1500],
  ['тормозные колодки', 3500, 1200],
  ['страховка ОСАГО', 9000, 0],
  ['шиномонтаж', 0, 3000],
  ['лампочка ближнего света', 400, 0],
  ['диагностика подвески', 0, 1500],
  ['аккумулятор', 8500, 0],
  ['щётки стеклоочистителя', 1200, 0],
] as const;
const vehicleLog = (
  sheet: string,
  from: Date,
  to: Date,
  everyDays: number,
  km0: number,
  kmPerDay: number,
) => {
  const out: ImportVehicle['incidents'] = [];
  let row = 2;
  for (
    let t = from.getTime();
    t <= to.getTime();
    t += everyDays * 86400000 * (0.6 + rnd() * 0.8)
  ) {
    const [title, parts, labor] = pick(SERVICE);
    const d = new Date(t);
    const p = Math.round(parts * (0.8 + rnd() * 0.5));
    const l = Math.round(labor * (0.8 + rnd() * 0.5));
    out.push({
      date: iso(d),
      mileage: String(
        Math.round(km0 + ((t - from.getTime()) / 86400000) * kmPerDay),
      ),
      title,
      partsCost: String(p),
      laborCost: String(l),
      total: String(p + l),
      counterparty: pick(['автосервис', 'ozon', 'автодок', null]),
      sourceSheet: sheet,
      sourceRow: row++,
    });
  }
  return out;
};
const planned = (sheet: string, titles: string[], fromRow: number) =>
  titles.map((title, i) => ({
    title,
    sourceSheet: sheet,
    sourceRow: fromRow + i,
  }));
const carLog = vehicleLog(
  'dev/Семейный авто',
  new Date(Date.UTC(2023, 2, 1)),
  end,
  45,
  61000,
  40,
);
const motoLog = vehicleLog(
  'dev/Скутер',
  new Date(Date.UTC(2024, 4, 1)),
  end,
  90,
  1200,
  8,
);
const oldLog = vehicleLog(
  'dev/Старый авто',
  new Date(Date.UTC(2019, 0, 1)),
  new Date(Date.UTC(2022, 11, 1)),
  60,
  150000,
  45,
);
const vehicles: ImportVehicle[] = [
  {
    name: 'Семейный авто',
    kind: 'car',
    model: 'Hatchback 1.6',
    purchaseDate: '2023-03-01',
    purchasePrice: '1150000',
    currentPrice: '980000',
    incidents: [
      ...carLog,
      ...planned(
        'dev/Семейный авто',
        [
          'Стук в передней подвеске',
          'Заменить салонный фильтр',
          'Зимняя резина (сезон 26/27)',
        ],
        500,
      ),
    ],
  },
  {
    name: 'Скутер',
    kind: 'moto',
    model: 'Scooter 150',
    purchaseDate: '2024-05-01',
    purchasePrice: '260000',
    currentPrice: '210000',
    incidents: [
      ...motoLog,
      ...planned('dev/Скутер', ['Поменять ремень вариатора'], 500),
    ],
  },
  {
    name: 'Старый авто',
    kind: 'car',
    model: 'Sedan 1.4',
    purchaseDate: '2019-01-01',
    purchasePrice: '450000',
    currentPrice: '300000',
    archived: true,
    incidents: oldLog,
  },
];

const file: ImportFile = {
  format: 'homeaccounting-import',
  version: 1,
  dictionary: {
    categories: [...Object.keys(SPEND), 'путешествия', 'соц обязательства'],
    tags: [],
    projects: PROJECTS.map(({ name, description }) => ({ name, description })),
    counterparties: [
      ...new Set(Object.values(SPEND).flatMap(([, cps]) => cps)),
    ],
    banks: BANKS,
    sources: ['tbank', 'Инвестиции'],
  },
  rows,
  vehicles,
};
// Project tree / finished flags are not part of the import format; seed-dev applies them.
const out = resolve(import.meta.dirname, '../seed/dev.json');
await mkdir(resolve(out, '..'), { recursive: true });
await writeFile(
  out,
  JSON.stringify({ ...file, devProjects: PROJECTS }, null, 1) + '\n',
);
console.log(
  `wrote ${out}: ${rows.length} rows (${bad.length} deliberately broken)`,
);
