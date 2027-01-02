import { NextResponse } from 'next/server';
import { prisma } from '@homeaccounting/db';
import { ApiError } from './errors';
import { once } from './idempotency';
import { authenticateKey } from './keys';
import { SCOPE_LABEL, scopeAllows, type ApiScope } from './scopes';

export { ApiError };

type Ctx<P> = {
  req: Request;
  url: URL;
  params: P;
  userId: string;
  /** access level of the key, for checks that depend on the values */
  scope: ApiScope;
};

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });

/**
 * Wrap a /api/v1 handler: API key only (never the browser session, so there is no CSRF surface),
 * scope check, JSON errors, at-most-once POSTs with an Idempotency-Key.
 */
export function apiRoute<P = object>(
  scope: ApiScope,
  handler: (ctx: Ctx<P>) => Promise<unknown>,
  status = 200,
) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    try {
      const key = await authenticateKey(req);
      if (!key) throw new ApiError(401, 'Missing, unknown or expired API key');
      if (!scopeAllows(key.scope, scope))
        throw new ApiError(
          403,
          `This API key is "${SCOPE_LABEL[key.scope]}"; the request needs "${SCOPE_LABEL[scope]}"`,
        );
      const ctx = {
        req,
        url: new URL(req.url),
        params: await params,
        userId: key.userId,
        scope: key.scope,
      };
      if (req.method !== 'POST') return json(await handler(ctx), status);
      const r = await once(req, key.userId, () => handler(ctx));
      return json(
        r.body,
        status,
        r.replayed ? { 'Idempotent-Replayed': 'true' } : {},
      );
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message }, e.status);
      if ((e as { code?: string }).code === 'P2025')
        return json({ error: 'Not found' }, 404);
      console.error('api v1 failed', req.method, new URL(req.url).pathname, e);
      return json({ error: 'Internal error' }, 500);
    }
  };
}

export type Body = Record<string, string | undefined>;

/**
 * JSON object with only the `allowed` keys; numbers become text, null becomes '' (= clear).
 * Unknown keys are an error, so a typo in a script doesn't silently lose data.
 */
export async function readBody(
  req: Request,
  allowed: readonly string[],
): Promise<Body> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError(400, 'Body must be JSON');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new ApiError(400, 'Body must be a JSON object');
  const out: Body = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!allowed.includes(k))
      throw new ApiError(
        400,
        `Unknown field "${k}". Allowed: ${allowed.join(', ')}`,
      );
    const ok =
      k === 'archived'
        ? typeof v === 'boolean'
        : v === null || typeof v === 'string' || typeof v === 'number';
    if (!ok)
      throw new ApiError(
        400,
        k === 'archived'
          ? '"archived" must be true or false'
          : `"${k}" must be text, a number or null`,
      );
    out[k] = v === null ? '' : String(v);
  }
  return out;
}

/** Reject query parameters the endpoint doesn't know (a typo must not return unfiltered data). */
export function checkQuery(url: URL, allowed: readonly string[]) {
  for (const k of url.searchParams.keys())
    if (!allowed.includes(k))
      throw new ApiError(
        400,
        `Unknown parameter "${k}". Allowed: ${allowed.join(', ')}`,
      );
}

export function readLimit(url: URL, fallback: number) {
  const v = url.searchParams.get('limit');
  if (v == null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 200)
    throw new ApiError(400, 'limit must be 1–200');
  return n;
}

export function intId(v: string) {
  if (!/^\d{1,9}$/.test(v)) throw new ApiError(404, 'Not found');
  return Number(v);
}

/** Unwrap the shared validators' `{ data } | { error }`. */
export function valid<T>(r: { data: T } | { error: string }): T {
  if ('error' in r) throw new ApiError(400, r.error);
  return r.data;
}

export type RefKind =
  'category' | 'counterparty' | 'bank' | 'project' | 'source';

/** Dictionary entry given by id or by name (any case) → id as text. */
export async function ref(kind: RefKind, value: string): Promise<string> {
  const v = value.trim();
  if (!v || /^\d+$/.test(v)) return v;
  const args = {
    where: { name: { equals: v, mode: 'insensitive' as const } },
    select: { id: true, name: true },
  };
  const find = {
    category: () => prisma.category.findMany(args),
    counterparty: () => prisma.counterparty.findMany(args),
    bank: () => prisma.bank.findMany(args),
    project: () => prisma.project.findMany(args),
    source: () => prisma.incomeSource.findMany(args),
  };
  const found = await find[kind]();
  const hit =
    found.find((x) => x.name === v) ??
    (found.length === 1 ? found[0] : undefined);
  if (!hit)
    throw new ApiError(
      400,
      found.length
        ? `Several entries match ${kind} "${v}"; use the id`
        : `Unknown ${kind} "${v}" (see GET /api/v1/dictionaries)`,
    );
  return String(hit.id);
}

export const todayUtc = () => new Date().toISOString().slice(0, 10);
