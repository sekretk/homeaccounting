import { prisma } from '@homeaccounting/db';
import { API_INCOME_FIELDS, toIncomeInput } from '@/lib/api/inputs';
import { apiRoute, readBody, valid } from '@/lib/api/route';
import { incomeData } from '@/lib/incomes/input';
import { incomeInput, incomeRow } from '@/lib/incomes/query';

type P = { id: string };

export const GET = apiRoute<P>('read', ({ params }) => incomeRow(params.id));

/** Change only the given fields; the ruble value and tax are recomputed. */
export const PATCH = apiRoute<P>('write', async ({ req, params }) => {
  const cur = await incomeRow(params.id);
  const input = await toIncomeInput(await readBody(req, API_INCOME_FIELDS));
  const data = valid(
    await incomeData({ ...incomeInput(cur), ...input }, cur.source?.id),
  );
  await prisma.income.update({ where: { id: params.id }, data });
  return incomeRow(params.id);
});

export const DELETE = apiRoute<P>('write', async ({ params }) => {
  await prisma.income.delete({ where: { id: params.id } });
  return { ok: true };
});
