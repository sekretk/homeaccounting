import { NextResponse } from 'next/server';
import { auth, isAllowed } from '@/auth';
import {
  filteredSummary,
  filtersWhere,
  readFilters,
} from '@/lib/expenses/filters';

/** GET /api/expenses/summary?<filters> → { count, sum, sumAdjusted } over ALL matching expenses. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const where = await filtersWhere(readFilters(new URL(req.url).searchParams));
  return NextResponse.json(await filteredSummary(where));
}
