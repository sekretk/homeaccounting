import { prisma } from '@homeaccounting/db';
import {
  defaultVehicleIcon,
  svgDataUri,
} from '@homeaccounting/db/vehicle-icons';
import { computeStats, linkedTotals } from '@/lib/vehicle-stats';

export type GarageWidget = {
  vehicles: {
    id: number;
    name: string;
    model: string | null;
    icon: string;
    maintenancePerMonth: number;
    maintenancePerKm: number | null;
    kmPerMonth: number | null;
    todos: number;
    notFixed: number;
  }[];
};

/** Active vehicles with the figures from the spreadsheet report: maintenance/month, per km, km/month. */
export async function loadGarage(): Promise<GarageWidget> {
  const vehicles = await prisma.vehicle.findMany({
    where: { archived: false },
    include: { incidents: true },
    orderBy: { name: 'asc' },
  });
  const linked = await linkedTotals(
    vehicles.flatMap((v) => v.incidents.map((i) => i.id)),
  );
  return {
    vehicles: vehicles.map((v) => {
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
        model: v.model,
        icon: svgDataUri(v.icon ?? defaultVehicleIcon(v.kind)),
        maintenancePerMonth: s.servicePerMonth,
        maintenancePerKm: s.servicePerKm,
        kmPerMonth: s.kmPerMonth,
        todos: s.plannedCount,
        notFixed: s.openCount,
      };
    }),
  };
}
