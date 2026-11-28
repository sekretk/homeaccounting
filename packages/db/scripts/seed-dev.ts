/**
 * Local development seed — never run against production.
 *
 *   npm run db:seed:dev            # uses ../../Траты_Доходы.xlsx (git-ignored)
 *   npm run db:seed:dev -- path/to/file.xlsx
 *
 * Runs the same import as the /import page (dictionary → staging → auto-import of clean rows)
 * and creates a dev login: dev@local.test / devpassword (add dev@local.test to ALLOWED_EMAILS).
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { prisma } from '../src/index.ts';
import { hashPassword } from '../src/password.ts';
import {
  parseWorkbook,
  stageWorkbook,
  importSummary,
} from '../src/import/index.ts';

const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1|postgres)[:/]/.test(url)) {
  console.error(
    `Refusing to seed a non-local database (${url.replace(/:[^:@/]+@/, ':***@')})`,
  );
  process.exit(1);
}

const file = resolve(process.argv[2] ?? '../../Траты_Доходы.xlsx');
const started = Date.now();
const wb = await parseWorkbook(await readFile(file));
console.log(`parsed ${wb.rows.length} rows from ${wb.sheets.length} sheets`);
const res = await stageWorkbook(wb);
console.log(
  `staged ${res.staged}, imported ${res.imported}, needs review ${res.pending}`,
);

const email = 'dev@local.test';
await prisma.user.upsert({
  where: { email },
  create: {
    email,
    name: 'Dev',
    passwordHash: await hashPassword('devpassword'),
  },
  update: {},
});

const s = await importSummary();
console.log(
  'pending issues:',
  s.issues.map((i) => `${i.type}=${i.count}`).join(', '),
);
console.log(
  `done in ${((Date.now() - started) / 1000).toFixed(1)}s — login: ${email} / devpassword`,
);
await prisma.$disconnect();
