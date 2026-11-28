import { NextResponse } from 'next/server';
import { auth, isAllowed } from '@/auth';
import { EXPENSES_PAGE_SIZE } from '@/lib/config';
import { filtersWhere, readFilters } from '@/lib/expenses/filters';
import { expensePage } from '@/lib/expenses/query';

/** GET /api/expenses?cursor=<last id>[&filters] → { rows, nextCursor } (EXPENSES_PAGE_SIZE per chunk). */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  // optional filters (Reports → Expenses), all combined with AND
  const where = await filtersWhere(readFilters(sp));
  return NextResponse.json(
    await expensePage(sp.get('cursor'), EXPENSES_PAGE_SIZE, where),
  );
}
