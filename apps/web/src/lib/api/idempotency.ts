import { createHash } from 'node:crypto';
import { prisma } from '@homeaccounting/db';
import { ApiError } from './errors';

const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Run a creating request at most once per Idempotency-Key (ADR 0008). The key is reserved before the
 * work starts, so two simultaneous retries can't both create. A request refused with an ApiError
 * changed nothing and frees the key; after any other failure the outcome is unknown and the key
 * stays taken.
 */
export async function once(
  req: Request,
  userId: string,
  run: () => Promise<unknown>,
): Promise<{ body: unknown; replayed: boolean }> {
  const key = req.headers.get('idempotency-key')?.trim();
  if (!key) return { body: await run(), replayed: false };
  if (key.length > 200)
    throw new ApiError(400, 'Idempotency-Key is limited to 200 characters');
  const fingerprint = createHash('sha256')
    .update(`${new URL(req.url).pathname}\n${await req.clone().text()}`)
    .digest('hex');
  await prisma.apiRequest.deleteMany({
    where: { userId, createdAt: { lt: new Date(Date.now() - KEEP_MS) } },
  });
  const { count } = await prisma.apiRequest.createMany({
    data: { userId, key, fingerprint },
    skipDuplicates: true,
  });
  const where = { userId_key: { userId, key } };
  if (!count) {
    const first = await prisma.apiRequest.findUnique({ where });
    if (first && first.fingerprint !== fingerprint)
      throw new ApiError(
        422,
        'This Idempotency-Key was already used for a different request',
      );
    if (first?.response == null)
      throw new ApiError(
        409,
        'A request with this Idempotency-Key is running or was interrupted; check with GET whether the entry exists',
      );
    return { body: first.response, replayed: true };
  }
  let body: unknown;
  try {
    body = await run();
  } catch (e) {
    if (e instanceof ApiError)
      await prisma.apiRequest.deleteMany({ where: { userId, key } });
    throw e;
  }
  await prisma.apiRequest.update({ where, data: { response: body as object } });
  return { body, replayed: false };
}
