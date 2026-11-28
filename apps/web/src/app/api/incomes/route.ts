import { NextResponse } from 'next/server';
import { auth, isAllowed } from '@/auth';
import { incomePage } from '@/lib/incomes/query';

/** GET /api/incomes?cursor=<last id> → { rows, nextCursor } */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json(
    await incomePage(new URL(req.url).searchParams.get('cursor')),
  );
}
