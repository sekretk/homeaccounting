import type { ExpenseInput } from '@/lib/expenses/input';
import type { RecordInput } from '@/lib/records';
import { ref, type Body } from './route';

export const API_EXPENSE_FIELDS = [
  'date',
  'description',
  'amount',
  'coefficient',
  'category',
  'counterparty',
  'bank',
  'project',
  'record',
] as const;

/** API body → the form's fields, only the given ones. Names become ids; null project/record = none. */
export async function toExpenseInput(b: Body): Promise<Partial<ExpenseInput>> {
  const out: Partial<ExpenseInput> = {};
  for (const k of ['date', 'description', 'amount', 'coefficient'] as const)
    if (b[k] !== undefined) out[k] = b[k];
  if (b.category !== undefined)
    out.categoryId = await ref('category', b.category);
  if (b.counterparty !== undefined)
    out.counterpartyId = await ref('counterparty', b.counterparty);
  if (b.bank !== undefined) out.bankId = await ref('bank', b.bank);
  if (b.project !== undefined)
    out.projectId =
      !b.project || b.project === 'none'
        ? 'none'
        : await ref('project', b.project);
  if (b.record !== undefined) out.recordId = b.record || 'none';
  return out;
}

const RECORD_TEXT = [
  'title',
  'status',
  'date',
  'mileage',
  'partsCost',
  'laborCost',
  'total',
  'comment',
] as const;
export const API_RECORD_FIELDS = [...RECORD_TEXT, 'counterparty'] as const;

/** API body → the garage form's fields, only the given ones. */
export async function toRecordInput(b: Body): Promise<Partial<RecordInput>> {
  const out: Partial<RecordInput> = {};
  for (const k of RECORD_TEXT) if (b[k] !== undefined) out[k] = b[k];
  if (b.counterparty !== undefined)
    out.counterpartyId = await ref('counterparty', b.counterparty);
  return out;
}
