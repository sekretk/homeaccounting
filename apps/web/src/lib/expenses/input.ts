import { prisma } from '@homeaccounting/db';

/** Fields of an expense as the form/inline editor sends them. projectId: "none" = explicitly no project. */
export type ExpenseInput = {
  date: string;
  description: string;
  amount: string;
  coefficient: string;
  categoryId: string;
  counterpartyId: string;
  bankId: string;
  projectId: string;
  /** optional link to a garage record; "none" or empty = not about a vehicle */
  recordId: string;
};
export type ExpenseField = keyof ExpenseInput;

const toId = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);

/** Validate one field → Prisma data. All but the garage record are mandatory; names must be existing entries. */
export async function expenseField(
  name: ExpenseField,
  raw: string,
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const v = (raw ?? '').trim();
  switch (name) {
    case 'date': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))
        return { error: 'Date is required' };
      return { data: { date: new Date(`${v}T00:00:00Z`) } };
    }
    case 'description':
      return v
        ? { data: { description: v } }
        : { error: 'Description is required' };
    case 'amount': {
      const n = Number(v.replace(',', '.').replace(/\s/g, ''));
      return v && Number.isFinite(n) && n > 0
        ? { data: { amount: n } }
        : { error: 'Amount must be a positive number' };
    }
    case 'coefficient': {
      const n = Number(v);
      return v && n >= 0 && n <= 1
        ? { data: { coefficient: n } }
        : { error: 'Coefficient must be between 0 and 1' };
    }
    case 'categoryId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.category.count({ where: { id, archived: false } }));
      return ok
        ? { data: { categoryId: id } }
        : { error: 'Choose a category from the list' };
    }
    case 'counterpartyId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.counterparty.count({ where: { id, archived: false } }));
      return ok
        ? { data: { counterpartyId: id } }
        : { error: 'Choose a counterparty from the list' };
    }
    case 'bankId': {
      const id = toId(v);
      const ok =
        id != null &&
        (await prisma.bank.count({ where: { id, archived: false } }));
      return ok
        ? { data: { bankId: id } }
        : { error: 'Choose a bank from the list' };
    }
    case 'projectId': {
      if (v === 'none') return { data: { projectId: null } };
      const id = toId(v);
      const ok = id != null && (await prisma.project.count({ where: { id } }));
      return ok
        ? { data: { projectId: id } }
        : { error: 'Choose a project or “No project”' };
    }
    case 'recordId': {
      if (!v || v === 'none') return { data: { incidentId: null } };
      const id = toId(v);
      const ok =
        id != null && (await prisma.vehicleIncident.count({ where: { id } }));
      return ok
        ? { data: { incidentId: id } }
        : { error: 'Choose a vehicle record from the list' };
    }
  }
}

export const EXPENSE_FIELDS: ExpenseField[] = [
  'date',
  'description',
  'amount',
  'coefficient',
  'categoryId',
  'counterpartyId',
  'bankId',
  'projectId',
  'recordId',
];

/** Validate a whole expense; the first problem wins. */
export async function expenseData(
  input: ExpenseInput,
): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const data: Record<string, unknown> = {};
  for (const f of EXPENSE_FIELDS) {
    const r = await expenseField(f, input[f]);
    if ('error' in r) return r;
    Object.assign(data, r.data);
  }
  return { data };
}
