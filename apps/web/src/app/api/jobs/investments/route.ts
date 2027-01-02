import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { updateInvestments } from '@/lib/investments/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jobKey(req: Request) {
  const expected = process.env.INVESTMENTS_JOB_KEY;
  const header = req.headers.get('authorization') ?? '';
  if (!expected || expected.length < 32 || !header.startsWith('Bearer '))
    return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Called daily by the CronJob (ADR 0009). The key can only start an update; no amounts are returned. */
export async function POST(req: Request) {
  if (!jobKey(req))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { error } = await updateInvestments();
  return error
    ? NextResponse.json({ error }, { status: 502 })
    : NextResponse.json({ ok: true });
}
