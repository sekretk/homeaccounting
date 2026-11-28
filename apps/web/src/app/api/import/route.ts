import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { readImportFile, stageImport } from '@homeaccounting/db/import';
import { auth, isAllowed } from '@/auth';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_BYTES = 50 * 1024 * 1024;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Operator access without a browser session (decision 0002): `Authorization: Bearer $IMPORT_TOKEN`,
 * accepted only for requests that reach the pod over loopback, i.e. `kubectl port-forward`.
 * - Next.js sets X-Forwarded-For to the socket address when it is absent (base-server), so a
 *   port-forwarded request arrives with X-Forwarded-For = 127.0.0.1 / ::1.
 * - Traffic through the public ingress carries Traefik's X-Real-Ip and an X-Forwarded-For of the
 *   real client; Traefik drops client-supplied forwarding headers (untrusted by default).
 */
function operatorToken(req: Request): boolean {
  const expected = process.env.IMPORT_TOKEN;
  const header = req.headers.get('authorization') ?? '';
  if (!expected || expected.length < 32 || !header.startsWith('Bearer '))
    return false;
  const xff = (req.headers.get('x-forwarded-for') ?? '').trim();
  if (req.headers.has('x-real-ip') || !LOOPBACK.has(xff)) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Upload of an import JSON file (multipart field "file"), see `npm run data:convert`. */
export async function POST(req: Request) {
  const operator = operatorToken(req);
  if (!operator) {
    const session = await auth();
    if (!session?.user?.id || !isAllowed(session.user.email))
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  // Browser uploads are redirected back to the page; operator calls get JSON.
  const reply = (q: Record<string, string | number>) =>
    operator
      ? NextResponse.json(q, { status: q.error ? 400 : 200 })
      : NextResponse.redirect(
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
    console.log(
      `import (${operator ? 'operator token' : 'user session'}): ${JSON.stringify(r)}`,
    );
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
