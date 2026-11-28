import { NextResponse } from 'next/server';
import { auth, isAllowed } from '@/auth';

/** Wrap a widget's data loader as its own GET endpoint (auth + JSON + no caching). */
export function widgetRoute<T>(load: (url: URL) => Promise<T>) {
  return async function GET(req: Request) {
    const session = await auth();
    if (!session?.user?.id || !isAllowed(session.user.email))
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    try {
      return NextResponse.json(await load(new URL(req.url)), {
        headers: { 'Cache-Control': 'no-store' },
      });
    } catch (e) {
      console.error('widget failed', req.url, e);
      return NextResponse.json({ error: 'failed' }, { status: 500 });
    }
  };
}

export { monthKey, monthLabel, monthStart } from './months';
