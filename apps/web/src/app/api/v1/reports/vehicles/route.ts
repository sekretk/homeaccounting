import { prisma } from '@homeaccounting/db';
import { apiRoute } from '@/lib/api/route';
import { computeStats, linkedTotals } from '@/lib/vehicle-stats';

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

/** GET /api/v1/reports/vehicles → the statistics of the garage pages, per vehicle. */
export const GET = apiRoute('read', async () => {
  const vehicles = await prisma.vehicle.findMany({
    include: { incidents: true },
    orderBy: [{ archived: 'asc' }, { name: 'asc' }],
  });
  const linked = await linkedTotals(
    vehicles.flatMap((v) => v.incidents.map((i) => i.id)),
  );
  return {
    rows: vehicles.map((v) => {
      const s = computeStats(
        v,
        v.incidents.map((i) => ({
          ...i,
          linkedTotal: linked.get(i.id)?.total ?? 0,
        })),
      );
      return {
        id: v.id,
        name: v.name,
        archived: v.archived,
        ...s,
        first: day(s.first),
        last: day(s.last),
      };
    }),
  };
});
