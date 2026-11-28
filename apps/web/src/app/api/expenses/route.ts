import { NextResponse } from 'next/server';
import { auth, isAllowed } from '@/auth';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { expensePage } from '@/lib/expenses/query';

/** GET /api/expenses?cursor=<last id> → { rows, nextCursor } (EXPENSES_PAGE_SIZE per chunk). */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const cursor = new URL(req.url).searchParams.get('cursor');
  return NextResponse.json(await expensePage(cursor, EXPENSES_PAGE_SIZE));
}
