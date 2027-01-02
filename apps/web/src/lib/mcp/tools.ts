import { z } from 'zod';
import { EXPENSE_GROUPS, INCOME_GROUPS } from '@/lib/api/reports';
import type { ApiScope } from '@/lib/api/scopes';
import { RECORD_STATUSES } from '@/lib/records-shared';
import type { ApiCall } from './call';

/** MCP tools (ADR 0010): each one is a v1 request. Descriptions are read by a language model. */
type Shape = Record<string, z.ZodType>;
export type Tool = {
  name: string;
  title: string;
  description: string;
  scope: ApiScope;
  /** changes or removes existing data */
  destructive?: boolean;
  input: z.ZodObject;
  call: (args: never) => ApiCall;
};

const tool = <S extends Shape>(
  t: Omit<Tool, 'input' | 'call'> & {
    input: S;
    call: (args: z.infer<z.ZodObject<S>>) => ApiCall;
  },
): Tool => ({
  ...t,
  // unknown arguments are an error, as in v1: a typo must not be lost silently
  input: z.strictObject(t.input),
  call: t.call as Tool['call'],
});

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe('YYYY-MM-DD');
const name = (what: string) =>
  z.string().min(1).describe(`${what}: existing name or id, see list_names`);
const rowId = z.string().min(1).max(60).describe('id from the list');
const numId = (what: string) => z.int().positive().describe(what);
const range = {
  from: date.optional().describe('first day, YYYY-MM-DD'),
  to: date.optional().describe('last day, YYYY-MM-DD'),
};
const page = {
  limit: z.int().min(1).max(200).optional().describe('default 50'),
  cursor: z.string().optional().describe('nextCursor of the previous page'),
};
const requestKey = z
  .string()
  // sent as an HTTP header
  .regex(/^[\x21-\x7e]{1,200}$/)
  .describe(
    'Retry protection: a new unique text without spaces for every entry you mean to create, e.g. a UUID. When repeating a call that failed or timed out, send the same one: no duplicate is created.',
  );
const groupBy = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .array(z.enum(values))
    .min(1)
    .max(2)
    .optional()
    .describe('one or two dimensions; without it only the totals');

const expenseFilters = {
  ...range,
  q: z.string().optional().describe('text in the description'),
  amountMin: z.number().optional(),
  amountMax: z.number().optional(),
  category: name('category, with its sub-categories').optional(),
  counterparty: name('counterparty').optional(),
  bank: name('bank').optional(),
  project: name('project, or "none"').optional(),
  coefMin: z.number().optional(),
  coefMax: z.number().optional(),
};
const incomeFilters = {
  ...range,
  q: z.string().optional().describe('text in the description'),
  source: name('income source').optional(),
};

const expense = {
  description: z.string().min(1),
  amount: z.number().positive().describe('rubles, as paid'),
  category: name('category'),
  counterparty: name('counterparty'),
};
const expenseExtra = {
  bank: name('bank').optional(),
  coefficient: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe("the household's share of the amount"),
  project: name('project').nullable().optional(),
  record: numId('garage record this expense belongs to').nullable().optional(),
};
const income = {
  description: z.string().min(1),
  source: name('income source'),
  amount: z.number().positive().describe('in the given currency'),
};
const incomeExtra = {
  currency: z.enum(['RUB', 'USD', 'UZS']).optional(),
  rate: z
    .number()
    .positive()
    .optional()
    .describe('rubles per unit; required unless RUB'),
  taxRate: z.number().min(0).max(100).optional().describe('percent'),
  comment: z.string().nullable().optional(),
};
const title = z.string().min(1).describe('what was or must be done');
const status = z
  .enum(RECORD_STATUSES)
  .describe('done; open = a problem that is not fixed; planned = to do');
const recordExtra = {
  status: status.optional(),
  date: date.nullable().optional(),
  mileage: z.int().min(0).nullable().optional().describe('km'),
  partsCost: z.number().min(0).nullable().optional(),
  laborCost: z.number().min(0).nullable().optional(),
  total: z
    .number()
    .min(0)
    .nullable()
    .optional()
    .describe('default: parts + labor'),
  counterparty: name('service or shop').nullable().optional(),
  comment: z.string().nullable().optional(),
};
const kind = z.enum([
  'categories',
  'projects',
  'counterparties',
  'banks',
  'sources',
]);
const parent = name('top-level category or project to put it under');

const optional = <S extends Shape>(shape: S) =>
  Object.fromEntries(
    Object.entries(shape).map(([k, v]) => [k, v.optional()]),
  ) as { [K in keyof S]: z.ZodOptional<S[K]> };

export const TOOLS: Tool[] = [
  // ---------- read ----------
  tool({
    name: 'list_names',
    title: 'List categories and other names',
    description:
      'All active categories, counterparties, banks, projects and income sources. Expenses and incomes can only use these. Call it before adding an entry if unsure of a name.',
    scope: 'read',
    input: {},
    call: () => ({ route: '/dictionaries' }),
  }),
  tool({
    name: 'list_expenses',
    title: 'Find expenses',
    description:
      'Expenses, newest first, one page at a time. For totals use report_expenses instead of adding up rows.',
    scope: 'read',
    input: { ...expenseFilters, ...page },
    call: (query) => ({ route: '/expenses', query }),
  }),
  tool({
    name: 'get_expense',
    title: 'Show an expense',
    description: 'One expense by id.',
    scope: 'read',
    input: { id: rowId },
    call: ({ id }) => ({ route: '/expenses/:id', params: { id } }),
  }),
  tool({
    name: 'list_incomes',
    title: 'Find incomes',
    description:
      'Incomes, newest first, one page at a time. For totals use report_incomes.',
    scope: 'read',
    input: { ...incomeFilters, ...page },
    call: (query) => ({ route: '/incomes', query }),
  }),
  tool({
    name: 'get_income',
    title: 'Show an income',
    description: 'One income by id.',
    scope: 'read',
    input: { id: rowId },
    call: ({ id }) => ({ route: '/incomes/:id', params: { id } }),
  }),
  tool({
    name: 'list_vehicles',
    title: 'List vehicles',
    description: 'Cars and motorcycles in the garage, with their ids.',
    scope: 'read',
    input: {},
    call: () => ({ route: '/vehicles' }),
  }),
  tool({
    name: 'list_garage_records',
    title: 'List garage records of a vehicle',
    description:
      'Service history, problems that are not fixed and planned work of one vehicle.',
    scope: 'read',
    input: {
      vehicleId: numId('from list_vehicles'),
      status: status.optional(),
    },
    call: ({ vehicleId, status }) => ({
      route: '/vehicles/:id/records',
      params: { id: String(vehicleId) },
      query: { status },
    }),
  }),
  tool({
    name: 'get_garage_record',
    title: 'Show a garage record',
    description: 'One garage record with its linked expenses.',
    scope: 'read',
    input: { id: numId('garage record id') },
    call: ({ id }) => ({ route: '/records/:id', params: { id: String(id) } }),
  }),
  tool({
    name: 'report_expenses',
    title: 'Expense report',
    description:
      'Totals over all matching expenses. sumAdjusted is the household share, the figure the app shows; sum is what was paid. topCategory rolls sub-categories up.',
    scope: 'read',
    input: { ...expenseFilters, groupBy: groupBy(EXPENSE_GROUPS) },
    call: ({ groupBy, ...query }) => ({
      route: '/reports/expenses',
      query: { ...query, groupBy: groupBy?.join(',') },
    }),
  }),
  tool({
    name: 'report_incomes',
    title: 'Income report',
    description: 'Totals in rubles over all matching incomes.',
    scope: 'read',
    input: { ...incomeFilters, groupBy: groupBy(INCOME_GROUPS) },
    call: ({ groupBy, ...query }) => ({
      route: '/reports/incomes',
      query: { ...query, groupBy: groupBy?.join(',') },
    }),
  }),
  tool({
    name: 'report_balance',
    title: 'Balance report',
    description: 'Income minus expenses in rubles, in total and per month.',
    scope: 'read',
    input: range,
    call: (query) => ({ route: '/reports/balance', query }),
  }),
  tool({
    name: 'report_vehicles',
    title: 'Vehicle report',
    description:
      'Per vehicle: service totals, cost per month and per km, number of open and planned records.',
    scope: 'read',
    input: {},
    call: () => ({ route: '/reports/vehicles' }),
  }),
  tool({
    name: 'report_investments',
    title: 'Investment report',
    description:
      'The brokerage account (ИИС) compared with prepaying the mortgage with the same money: current portfolio value, positions, settings and every month, newest first. surplus = portfolio - paidIn + taxRefunds - interestSaved + dividends; positive means investing is ahead. Surpluses of past months were recorded at the time and are never recalculated. Figures are as of updatedAt; lastError is set if the last update failed.',
    scope: 'read',
    input: {},
    call: () => ({ route: '/investments' }),
  }),

  // ---------- add ----------
  tool({
    name: 'add_expense',
    title: 'Add an expense',
    description:
      'Create an expense. Defaults: today (UTC), the default bank, coefficient 1, no project, no garage record.',
    scope: 'add',
    input: { requestKey, ...expense, date: date.optional(), ...expenseExtra },
    call: ({ requestKey, ...body }) => ({
      route: '/expenses',
      method: 'POST',
      body,
      requestKey,
    }),
  }),
  tool({
    name: 'add_income',
    title: 'Add an income',
    description: 'Create an income. Defaults: today (UTC), RUB.',
    scope: 'add',
    input: { requestKey, ...income, date: date.optional(), ...incomeExtra },
    call: ({ requestKey, ...body }) => ({
      route: '/incomes',
      method: 'POST',
      body,
      requestKey,
    }),
  }),
  tool({
    name: 'add_garage_record',
    title: 'Add a garage record',
    description:
      'Record a service that was done, a problem that is not fixed (open) or planned work. Defaults: done, today. It does not create an expense.',
    scope: 'add',
    input: {
      requestKey,
      vehicleId: numId('from list_vehicles'),
      title,
      ...recordExtra,
    },
    call: ({ requestKey, vehicleId, ...body }) => ({
      route: '/vehicles/:id/records',
      method: 'POST',
      params: { id: String(vehicleId) },
      body,
      requestKey,
    }),
  }),
  tool({
    name: 'add_investment_money',
    title: 'Add money paid in or dividends',
    description:
      'Record money paid into the brokerage account and/or dividends. Amounts are added to what the month already has, and the note is appended. A negative amount corrects a mistake and needs a full access key. It only keeps the books: no money is moved.',
    scope: 'add',
    input: {
      requestKey,
      month: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional()
        .describe('YYYY-MM, default: the current month'),
      paidIn: z.number().optional().describe('rubles'),
      dividends: z.number().optional().describe('rubles'),
      note: z.string().max(500).optional(),
    },
    call: ({ requestKey, ...body }) => ({
      route: '/investments/months',
      method: 'POST',
      body,
      requestKey,
    }),
  }),
  tool({
    name: 'refresh_investments',
    title: 'Update the portfolio from T-Invest',
    description:
      'Fetch the current portfolio from T-Invest and record it in the history, like "Update now" in the app. It runs by itself every day, so use it only when the user wants fresh figures. Can take up to 30 seconds. Then call report_investments.',
    scope: 'add',
    input: {},
    call: () => ({ route: '/investments/refresh', method: 'POST' }),
  }),

  // ---------- change and delete ----------
  tool({
    name: 'update_expense',
    title: 'Change an expense',
    description:
      'Change only the given fields. null clears project or record. record links the expense to a garage record.',
    scope: 'write',
    destructive: true,
    input: {
      id: rowId,
      ...optional(expense),
      date: date.optional(),
      ...expenseExtra,
    },
    call: ({ id, ...body }) => ({
      route: '/expenses/:id',
      method: 'PATCH',
      params: { id },
      body,
    }),
  }),
  tool({
    name: 'delete_expense',
    title: 'Delete an expense',
    description: 'Delete for good; there is no undo.',
    scope: 'write',
    destructive: true,
    input: { id: rowId },
    call: ({ id }) => ({
      route: '/expenses/:id',
      method: 'DELETE',
      params: { id },
    }),
  }),
  tool({
    name: 'update_income',
    title: 'Change an income',
    description:
      'Change only the given fields; the ruble value and tax are recomputed.',
    scope: 'write',
    destructive: true,
    input: {
      id: rowId,
      ...optional(income),
      date: date.optional(),
      ...incomeExtra,
    },
    call: ({ id, ...body }) => ({
      route: '/incomes/:id',
      method: 'PATCH',
      params: { id },
      body,
    }),
  }),
  tool({
    name: 'delete_income',
    title: 'Delete an income',
    description: 'Delete for good; there is no undo.',
    scope: 'write',
    destructive: true,
    input: { id: rowId },
    call: ({ id }) => ({
      route: '/incomes/:id',
      method: 'DELETE',
      params: { id },
    }),
  }),
  tool({
    name: 'update_garage_record',
    title: 'Change a garage record',
    description:
      'Change only the given fields. status "done" alone marks it done today.',
    scope: 'write',
    destructive: true,
    input: {
      id: numId('garage record id'),
      title: title.optional(),
      ...recordExtra,
    },
    call: ({ id, ...body }) => ({
      route: '/records/:id',
      method: 'PATCH',
      params: { id: String(id) },
      body,
    }),
  }),
  tool({
    name: 'delete_garage_record',
    title: 'Delete a garage record',
    description:
      'Delete for good; there is no undo. Linked expenses stay, without the link.',
    scope: 'write',
    destructive: true,
    input: { id: numId('garage record id') },
    call: ({ id }) => ({
      route: '/records/:id',
      method: 'DELETE',
      params: { id: String(id) },
    }),
  }),
  tool({
    name: 'add_name',
    title: 'Add a category or another name',
    description:
      'Create a category, project, counterparty, bank or income source. Ask the user first: a similar name often exists already.',
    scope: 'write',
    input: {
      kind,
      name: z.string().min(1),
      parent: parent.optional(),
    },
    call: ({ kind, ...body }) => ({
      route: '/dictionaries/:kind',
      method: 'POST',
      params: { kind },
      body,
    }),
  }),
  tool({
    name: 'update_name',
    title: 'Rename, move or archive a name',
    description:
      'Rename, move (parent, null = top level) or archive a category, project, counterparty, bank or income source. Existing entries keep it. For a project, archived means finished.',
    scope: 'write',
    destructive: true,
    input: {
      kind,
      id: numId('id from list_names'),
      name: z.string().min(1).optional(),
      parent: parent.nullable().optional(),
      archived: z.boolean().optional(),
    },
    call: ({ kind, id, ...body }) => ({
      route: '/dictionaries/:kind/:id',
      method: 'PATCH',
      params: { kind, id: String(id) },
      body,
    }),
  }),
  tool({
    name: 'update_investment_settings',
    title: 'Change mortgage rate or tax refunds',
    description:
      'Change only the given fields. The current surplus is computed with them; recorded ones stay.',
    scope: 'write',
    destructive: true,
    input: {
      mortgageRate: z
        .number()
        .min(0)
        .max(99)
        .optional()
        .describe('percent per year'),
      taxRefunds: z
        .number()
        .min(0)
        .optional()
        .describe('rubles, total of all refunds so far'),
    },
    call: (body) => ({ route: '/investments/settings', method: 'PATCH', body }),
  }),
];
