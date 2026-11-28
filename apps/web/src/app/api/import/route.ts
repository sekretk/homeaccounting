import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  readImportFile,
  runSqlImport,
  stageImport,
} from '@homeaccounting/db/import';
import { auth, isAllowed } from '@/auth';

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
 * - Operator (API key): body is a plain SQL script (Content-Type: application/sql), e.g.
 *   data/import.sql from `npm run data:convert`; run in one transaction, then staged rows are processed.
 * - Signed-in user (browser): multipart upload of an import JSON file; redirects back to /import.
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
  return uploadJson(req);
}

/** Browser upload of an import JSON file (multipart field "file"). */
async function uploadJson(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const reply = (q: Record<string, string | number>) =>
    NextResponse.redirect(
      new URL(
        `/import?${new URLSearchParams(q as Record<string, string>)}`,
        req.url,
      ),
      303,
    );

  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0)
    return reply({ error: 'Choose a .json import file first' });
  if (file.size > MAX_BYTES)
    return reply({ error: 'File is larger than 50 MB' });

  try {
    const r = await stageImport(readImportFile(JSON.parse(await file.text())));
    console.log(`import (user upload): ${JSON.stringify(r)}`);
    return reply({
      uploaded: 1,
      staged: r.staged,
      imported: r.imported,
      pending: r.pending,
      kept: r.skippedDone,
    });
  } catch (e) {
    console.error('import failed', e);
    return reply({ error: `Could not read the file: ${(e as Error).message}` });
  }
}
