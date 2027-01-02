import * as dictionary from '@/app/api/v1/dictionaries/[kind]/[id]/route';
import * as dictionaryKind from '@/app/api/v1/dictionaries/[kind]/route';
import * as dictionaries from '@/app/api/v1/dictionaries/route';
import * as expense from '@/app/api/v1/expenses/[id]/route';
import * as expenses from '@/app/api/v1/expenses/route';
import * as income from '@/app/api/v1/incomes/[id]/route';
import * as incomes from '@/app/api/v1/incomes/route';
import * as investmentMonths from '@/app/api/v1/investments/months/route';
import * as investmentRefresh from '@/app/api/v1/investments/refresh/route';
import * as investments from '@/app/api/v1/investments/route';
import * as investmentSettings from '@/app/api/v1/investments/settings/route';
import * as record from '@/app/api/v1/records/[id]/route';
import * as balanceReport from '@/app/api/v1/reports/balance/route';
import * as expenseReport from '@/app/api/v1/reports/expenses/route';
import * as incomeReport from '@/app/api/v1/reports/incomes/route';
import * as vehicleReport from '@/app/api/v1/reports/vehicles/route';
import * as vehicleRecords from '@/app/api/v1/vehicles/[id]/records/route';
import * as vehicles from '@/app/api/v1/vehicles/route';

type Params = Record<string, string>;
type Handler = (
  req: Request,
  ctx: { params: Promise<never> },
) => Promise<Response>;

const ROUTES = {
  '/dictionaries': dictionaries,
  '/dictionaries/:kind': dictionaryKind,
  '/dictionaries/:kind/:id': dictionary,
  '/expenses': expenses,
  '/expenses/:id': expense,
  '/incomes': incomes,
  '/incomes/:id': income,
  '/investments': investments,
  '/investments/months': investmentMonths,
  '/investments/refresh': investmentRefresh,
  '/investments/settings': investmentSettings,
  '/records/:id': record,
  '/reports/balance': balanceReport,
  '/reports/expenses': expenseReport,
  '/reports/incomes': incomeReport,
  '/reports/vehicles': vehicleReport,
  '/vehicles': vehicles,
  '/vehicles/:id/records': vehicleRecords,
} as const;

export type ApiCall = {
  route: keyof typeof ROUTES;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  params?: Params;
  query?: Record<string, string | number | undefined>;
  body?: Record<string, unknown>;
  requestKey?: string;
};

/**
 * Run a /api/v1 handler in this process, with the caller's own key. So the key and its access level are
 * checked again on every tool call, and validation and retry protection are exactly those of v1.
 */
export async function callV1(authorization: string, call: ApiCall) {
  const method = call.method ?? 'GET';
  const params = call.params ?? {};
  const url = new URL(
    `/api/v1${call.route.replace(/:(\w+)/g, (_, k) => encodeURIComponent(params[k]))}`,
    'http://mcp.internal',
  );
  for (const [k, v] of Object.entries(call.query ?? {}))
    if (v !== undefined) url.searchParams.set(k, String(v));
  const headers = new Headers({ authorization });
  if (call.requestKey) headers.set('idempotency-key', call.requestKey);
  if (call.body) headers.set('content-type', 'application/json');
  const handler = (ROUTES[call.route] as Partial<Record<string, unknown>>)[
    method
  ] as Handler;
  const res = await handler(
    new Request(url, {
      method,
      headers,
      body: call.body && JSON.stringify(call.body),
    }),
    { params: Promise.resolve(params as never) },
  );
  return {
    ok: res.ok,
    body: (await res.json()) as unknown,
    replayed: res.headers.has('idempotent-replayed'),
  };
}
