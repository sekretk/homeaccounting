import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { runSqlImport } from '@homeaccounting/db/import';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_BYTES = 50 * 1024 * 1024;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Operator access (decision 0002): `Authorization: Bearer $IMPORT_API_KEY`, where the key lives only
 * in the cluster Secret `homeaccounting-import` (set with kubectl). Accepted only over loopback,
 * i.e. `kubectl port-forward` to the pod:
 * - Next.js sets X-Forwarded-For to the socket address when it is absent (base-server), so a
 *   port-forwarded request arrives with X-Forwarded-For = 127.0.0.1 / ::1.
 * - Traffic through the public ingress carries Traefik's X-Real-Ip and an X-Forwarded-For of the
 *   real client; Traefik drops client-supplied forwarding headers (untrusted by default).
 */
function operatorKey(req: Request): boolean {
  const expected = process.env.IMPORT_API_KEY;
  const header = req.headers.get('authorization') ?? '';
  if (!expected || expected.length < 32 || !header.startsWith('Bearer '))
    return false;
  const xff = (req.headers.get('x-forwarded-for') ?? '').trim();
  if (req.headers.has('x-real-ip') || !LOOPBACK.has(xff)) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Operator-only import (ADR 0002): body is a plain SQL script (Content-Type: application/sql), e.g.
 * data/import.sql from `npm run data:convert`; run in one transaction, then staged rows are processed.
 * There is no browser import — it is a rare, manual procedure (scripts/prod-import.sh).
 */
export async function POST(req: Request) {
  if (operatorKey(req)) {
    if (!(req.headers.get('content-type') ?? '').startsWith('application/sql'))
      return NextResponse.json(
        { error: 'Operator imports take Content-Type: application/sql' },
        { status: 415 },
      );
    const sql = await req.text();
    if (!sql.trim() || sql.length > MAX_BYTES)
      return NextResponse.json(
        { error: 'Empty or oversized SQL script' },
        { status: 400 },
      );
    try {
      const r = await runSqlImport(sql);
      console.log(
        `import (operator SQL, ${sql.length} bytes): ${JSON.stringify(r)}`,
      );
      return NextResponse.json({ ok: true, ...r });
    } catch (e) {
      console.error('operator SQL import failed (rolled back)', e);
      return NextResponse.json(
        { error: `SQL failed, nothing changed: ${(e as Error).message}` },
        { status: 400 },
      );
    }
  }
  return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}
