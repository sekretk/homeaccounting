/**
 * Local development seed — refuses to run against a non-local database.
 *
 *   npm run db:seed:dev              # load seed/dev.json if the DB has no data yet
 *   npm run db:seed:dev -- --reset   # wipe transactions/import data and load again
 *
 * Loads the committed SYNTHETIC seed (seed/dev.json, see scripts/gen-dev-seed.ts) through the
 * same import pipeline as the /import page, and creates the dev login admin / admin.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { prisma } from '../src/index.ts';
import { hashPassword } from '../src/password.ts';
import { vehicleIcon, type IconSpec } from '../src/vehicle-icons.ts';
import {
  importSummary,
  readImportFile,
  stageImport,
} from '../src/import/index.ts';

const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1|postgres)[:/]/.test(url)) {
  console.error(
    `Refusing to seed a non-local database (${url.replace(/:[^:@/]+@/, ':***@')})`,
  );
  process.exit(1);
}
const reset = process.argv.includes('--reset');

// Dev login. "admin" is only in the local .env ALLOWED_EMAILS, never in production.
await prisma.user.upsert({
  where: { email: 'admin' },
  create: {
    email: 'admin',
    name: 'Admin',
    passwordHash: await hashPassword('admin', false),
  },
  update: {},
});

/** Made-up investments (ADR 0009); added on its own, so existing dev databases get it too. */
async function seedInvestments() {
  if (await prisma.investmentSettings.count()) return;
  const months = Array.from({ length: 14 }, (_, i) => ({
    month: new Date(Date.UTC(2025, 10 + i, 1)).toISOString().slice(0, 7),
    input: 10000 + (i % 3) * 5000,
    dividends: i % 4 === 3 ? 700 : 0,
    note: i === 3 ? '5000+5000' : null,
  }));
  await prisma.investmentMonth.createMany({ data: months });
  await prisma.investmentSettings.create({
    data: { mortgageRate: 9, taxRefunds: 6000 },
  });
  const snapshots = [];
  for (let d = 0; d < 400; d += 3) {
    const takenAt = new Date(Date.UTC(2025, 10, 20 + d, 18));
    const key = takenAt.toISOString().slice(0, 7);
    let paid = 0,
      interest = 0,
      dividends = 0;
    for (const m of months.filter((m) => m.month <= key)) {
      paid += m.input;
      interest += (paid * 9) / 1200;
      dividends += m.dividends;
    }
    const portfolio = Math.round(
      paid * (0.97 + d * 0.0003 + 0.04 * Math.sin(d / 25)),
    );
    const surplus = portfolio - paid + 6000 - interest + dividends;
    snapshots.push({ takenAt, portfolio, surplus: surplus.toFixed(2) });
  }
  await prisma.investmentSnapshot.createMany({ data: snapshots });
}

if (reset) {
  await prisma.$executeRaw`TRUNCATE investment_months, investment_snapshots, investment_settings RESTART IDENTITY`;
  await prisma.$executeRaw`TRUNCATE import_rows, import_mappings, expense_tags, expenses, incomes, vehicle_incidents, vehicles RESTART IDENTITY`;
  console.log('reset: transactions and import data removed');
} else if (
  (await prisma.expense.count()) + (await prisma.importRow.count()) >
  0
) {
  console.log(
    'dev seed: data already present — skipping (use --reset to reload). Login: admin / admin',
  );
  await seedInvestments();
  await prisma.$disconnect();
  process.exit(0);
}

await seedInvestments();
const json = JSON.parse(
  await readFile(resolve(import.meta.dirname, '../seed/dev.json'), 'utf8'),
);
const res = await stageImport(readImportFile(json));

// Project tree + finished flags (not part of the import format).
for (const p of json.devProjects ?? []) {
  const parent = p.parent
    ? await prisma.project.findUnique({ where: { name: p.parent } })
    : null;
  await prisma.project.update({
    where: { name: p.name },
    data: {
      parentId: parent?.id ?? null,
      finishedAt: p.finished ? new Date('2025-04-01') : null,
    },
  });
}

// Demo links (ADR 0003): attach some car expenses to the nearest incident of the family car.
const car = await prisma.vehicle.findUnique({
  where: { name: 'Семейный авто' },
  include: { incidents: { where: { status: 'done' } } },
});
if (car) {
  // An open problem (ADR 0007); the import format only knows done/planned.
  await prisma.vehicleIncident.updateMany({
    where: { vehicleId: car.id, title: 'Стук в передней подвеске' },
    data: { status: 'open', date: new Date('2026-11-15') },
  });
  const carExpenses = await prisma.expense.findMany({
    where: { category: { name: 'авто' }, incidentId: null },
    orderBy: { date: 'desc' },
    take: 6,
  });
  for (const e of carExpenses) {
    const nearest = car.incidents
      .filter((i) => i.date)
      .sort(
        (a, b) =>
          Math.abs(a.date!.getTime() - e.date.getTime()) -
          Math.abs(b.date!.getTime() - e.date.getTime()),
      )[0];
    if (nearest)
      await prisma.expense.update({
        where: { id: e.id },
        data: { incidentId: nearest.id },
      });
  }
}

// Cartoon icons for the synthetic vehicles (harness rule: every vehicle has one).
const DEV_ICONS: Record<string, IconSpec> = {
  'Семейный авто': { body: 'hatch', color: '#3b82f6' },
  Скутер: { body: 'naked-bike', color: '#22c55e', details: ['round-light'] },
  'Старый авто': { body: 'sedan', color: '#9ca3af' },
};
for (const [name, spec] of Object.entries(DEV_ICONS))
  await prisma.vehicle.updateMany({
    where: { name, icon: null },
    data: { icon: vehicleIcon(spec) },
  });

const s = await importSummary();
console.log(
  `dev seed: imported ${res.imported}, to review ${res.pending} (${s.issues.map((i) => `${i.type}=${i.count}`).join(', ')})`,
);
console.log('login: admin / admin');
await prisma.$disconnect();
