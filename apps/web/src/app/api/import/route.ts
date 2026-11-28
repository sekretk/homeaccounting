import { NextResponse } from 'next/server';
import { parseWorkbook, stageWorkbook } from '@homeaccounting/db/import';
import { auth, isAllowed } from '@/auth';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_BYTES = 20 * 1024 * 1024;

/** Upload of the household spreadsheet (multipart field "file"). Redirects back to /import. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const back = (q: Record<string, string | number>) =>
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
    return back({ error: 'Choose an .xlsx file first' });
  if (file.size > MAX_BYTES)
    return back({ error: 'File is larger than 20 MB' });

  try {
    const wb = await parseWorkbook(Buffer.from(await file.arrayBuffer()));
    const r = await stageWorkbook(wb);
    return back({
      uploaded: 1,
      staged: r.staged,
      imported: r.imported,
      pending: r.pending,
      kept: r.skippedDone,
    });
  } catch (e) {
    console.error('import failed', e);
    return back({ error: `Could not read the file: ${(e as Error).message}` });
  }
}
