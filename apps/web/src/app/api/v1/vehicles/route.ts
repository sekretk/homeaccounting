import { prisma } from '@homeaccounting/db';
import { apiRoute } from '@/lib/api/route';

/** GET /api/v1/vehicles → { rows }, archived ones last. */
export const GET = apiRoute('read', async () => ({
  rows: await prisma.vehicle.findMany({
    select: { id: true, name: true, kind: true, model: true, archived: true },
    orderBy: [{ archived: 'asc' }, { name: 'asc' }],
  }),
}));
