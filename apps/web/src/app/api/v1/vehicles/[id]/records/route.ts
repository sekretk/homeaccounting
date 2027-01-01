import { prisma } from '@homeaccounting/db';
import { API_RECORD_FIELDS, toRecordInput } from '@/lib/api/inputs';
import {
  ApiError,
  apiRoute,
  checkQuery,
  intId,
  readBody,
  todayUtc,
  valid,
} from '@/lib/api/route';
import { recordData, recordRows } from '@/lib/records';
import { isRecordStatus, RECORD_STATUSES } from '@/lib/records-shared';

type P = { id: string };

async function vehicleId(params: P) {
  const id = intId(params.id);
  if (!(await prisma.vehicle.count({ where: { id } })))
    throw new ApiError(404, 'Not found');
  return id;
}

/** GET /api/v1/vehicles/:id/records?status=done|open|planned → { rows } */
export const GET = apiRoute<P>('read', async ({ url, params }) => {
  checkQuery(url, ['status']);
  const status = url.searchParams.get('status') ?? undefined;
  if (status !== undefined && !isRecordStatus(status))
    throw new ApiError(
      400,
      `status must be one of: ${RECORD_STATUSES.join(', ')}`,
    );
  return {
    rows: await recordRows({ vehicleId: await vehicleId(params), status }),
  };
});

/** POST: only title is required. Status defaults to done; done and open records to today's date. */
export const POST = apiRoute<P>(
  'write',
  async ({ req, params }) => {
    const id = await vehicleId(params);
    const input = await toRecordInput(await readBody(req, API_RECORD_FIELDS));
    const status = input.status ?? 'done';
    const data = valid(
      await recordData({
        title: '',
        date: status === 'planned' ? '' : todayUtc(),
        mileage: '',
        partsCost: '',
        laborCost: '',
        total: '',
        counterpartyId: '',
        comment: '',
        ...input,
        status,
      }),
    );
    const r = await prisma.vehicleIncident.create({
      data: { ...data, vehicleId: id },
    });
    return (await recordRows({ id: r.id }))[0];
  },
  201,
);
