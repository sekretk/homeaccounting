import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@homeaccounting/db';
import { isAllowed } from '@/auth';
import { isScope } from './scopes';

/** Personal API keys for /api/v1 (ADR 0006). */
export type { ApiScope } from './scopes';

const HEADER = /^Bearer +(ha_[A-Za-z0-9_-]{43})$/i;
/** Don't write last_used_at on every request. */
const TOUCH_MS = 60_000;

// 256 random bits can't be guessed, so a fast hash is enough (no scrypt needed).
const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

export function newApiKey() {
  const key = `ha_${randomBytes(32).toString('base64url')}`;
  return { key, hash: hashKey(key), prefix: key.slice(0, 9) };
}

/** The key's owner and scope, or null. Owners removed from ALLOWED_EMAILS lose access at once. */
export async function authenticateKey(req: Request) {
  const key = req.headers.get('authorization')?.match(HEADER)?.[1];
  if (!key) return null;
  const row = await prisma.apiKey.findUnique({
    where: { hash: hashKey(key) },
    include: { user: { select: { id: true, email: true } } },
  });
  const now = Date.now();
  if (!row || !isScope(row.scope) || !isAllowed(row.user.email)) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= now) return null;
  if (!row.lastUsedAt || now - row.lastUsedAt.getTime() > TOUCH_MS)
    // updateMany: no error if the key is revoked at this very moment
    await prisma.apiKey.updateMany({
      where: { id: row.id },
      data: { lastUsedAt: new Date(now) },
    });
  return { userId: row.user.id, scope: row.scope };
}
