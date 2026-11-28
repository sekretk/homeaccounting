import { prisma } from '@homeaccounting/db';
import { PROJECT_PALETTE, nextProjectColor } from '@/lib/colors';

/** Flat dictionaries edited by the generic admin page (categories/projects have tree pages). */
export const DICTS = {
  banks: { title: 'Banks', usedBy: 'expenses', color: false },
  counterparties: {
    title: 'Counterparties',
    usedBy: 'expenses + garage records',
    color: false,
  },
  sources: { title: 'Income sources', usedBy: 'incomes', color: true },
  vehicles: { title: 'Vehicles', usedBy: 'garage records', color: false },
} as const;
export type DictKey = keyof typeof DICTS;
export const isDict = (k: string): k is DictKey => k in DICTS;

export type DictItem = {
  id: number;
  name: string;
  archived: boolean;
  color: string | null;
  uses: number;
  extra?: string;
};

export async function listDict(k: DictKey): Promise<DictItem[]> {
  const order = [{ archived: 'asc' as const }, { name: 'asc' as const }];
  switch (k) {
    case 'banks':
      return (
        await prisma.bank.findMany({
          orderBy: order,
          include: { _count: { select: { expenses: true } } },
        })
      ).map((b) => ({
        id: b.id,
        name: b.name,
        archived: b.archived,
        color: null,
        uses: b._count.expenses,
      }));
    case 'counterparties':
      return (
        await prisma.counterparty.findMany({
          orderBy: order,
          include: { _count: { select: { expenses: true, incidents: true } } },
        })
      ).map((c) => ({
        id: c.id,
        name: c.name,
        archived: c.archived,
        color: null,
        uses: c._count.expenses + c._count.incidents,
      }));
    case 'sources':
      return (
        await prisma.incomeSource.findMany({
          orderBy: order,
          include: { _count: { select: { incomes: true } } },
        })
      ).map((s) => ({
        id: s.id,
        name: s.name,
        archived: s.archived,
        color: s.color ?? PROJECT_PALETTE[s.id % PROJECT_PALETTE.length],
        uses: s._count.incomes,
      }));
    case 'vehicles':
      return (
        await prisma.vehicle.findMany({
          orderBy: order,
          include: { _count: { select: { incidents: true } } },
        })
      ).map((v) => ({
        id: v.id,
        name: v.name,
        archived: v.archived,
        color: null,
        uses: v._count.incidents,
        extra: v.kind,
      }));
  }
}

export async function createDict(k: DictKey, name: string, extra?: string) {
  switch (k) {
    case 'banks':
      return prisma.bank.create({ data: { name } });
    case 'counterparties':
      return prisma.counterparty.create({ data: { name } });
    case 'sources': {
      const used = await prisma.incomeSource.findMany({
        select: { color: true },
      });
      return prisma.incomeSource.create({
        data: { name, color: nextProjectColor(used.map((u) => u.color)) },
      });
    }
    case 'vehicles':
      return prisma.vehicle.create({
        data: { name, kind: extra === 'moto' ? 'moto' : 'car' },
      });
  }
}

export async function updateDict(
  k: DictKey,
  id: number,
  data: { name?: string; archived?: boolean; color?: string },
) {
  const { color, ...rest } = data;
  switch (k) {
    case 'banks':
      return prisma.bank.update({ where: { id }, data: rest });
    case 'counterparties':
      return prisma.counterparty.update({ where: { id }, data: rest });
    case 'sources':
      return prisma.incomeSource.update({
        where: { id },
        data: { ...rest, ...(color ? { color } : {}) },
      });
    case 'vehicles':
      return prisma.vehicle.update({ where: { id }, data: rest });
  }
}
