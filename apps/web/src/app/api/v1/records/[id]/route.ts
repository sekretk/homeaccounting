import { prisma } from '@homeaccounting/db';
import { API_RECORD_FIELDS, toRecordInput } from '@/lib/api/inputs';
import {
  ApiError,
  apiRoute,
  intId,
  readBody,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { noticedDate, recordData, recordRows } from '@/lib/records';

type P = { id: string };

async function one(id: number) {
  const [r] = await recordRows({ id });
  if (!r) throw new ApiError(404, 'Not found');
  return r;
}

const text = (v: unknown) => (v == null ? '' : String(v));

export const GET = apiRoute<P>('read', async ({ params }) =>
  one(intId(params.id)),
);

/** Change only the given fields. { "status": "done" } alone marks it done / fixed today. */
export const PATCH = apiRoute<P>('write', async ({ req, params }) => {
  const id = intId(params.id);
  const cur = await prisma.vehicleIncident.findUniqueOrThrow({ where: { id } });
  const input = await toRecordInput(await readBody(req, API_RECORD_FIELDS));
  const finishing = input.status === 'done' && cur.status !== 'done';
  const reopening = input.status === 'open' && cur.noticedDate != null;
  // a total that was just parts + labour follows them; a hand-entered one stays
  const derived =
    cur.total == null ||
    Number(cur.total) ===
      Number(cur.partsCost ?? 0) + Number(cur.laborCost ?? 0);
  const costsChange =
    input.partsCost !== undefined || input.laborCost !== undefined;
  const data = valid(
    await recordData({
      title: cur.title,
      status: cur.status,
      date: finishing
        ? todayUtc()
        : ((reopening ? cur.noticedDate : cur.date)
            ?.toISOString()
            .slice(0, 10) ?? ''),
      mileage: text(cur.mileage),
      partsCost: text(cur.partsCost),
      laborCost: text(cur.laborCost),
      total: derived && costsChange ? '' : text(cur.total),
      counterpartyId: text(cur.counterpartyId),
      comment: text(cur.comment),
      ...input,
    }),
  );
  await prisma.vehicleIncident.update({
    where: { id },
    data: { ...data, noticedDate: noticedDate(cur, data.status) },
  });
  return one(id);
});

/** Linked expenses stay, only the link goes. */
export const DELETE = apiRoute<P>('write', async ({ params }) => {
  await prisma.vehicleIncident.delete({ where: { id: intId(params.id) } });
  return { ok: true };
});
