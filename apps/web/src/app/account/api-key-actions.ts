'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@homeaccounting/db';
import { requireUser } from '@/auth';
import { newApiKey } from '@/lib/api/keys';
import { isScope } from '@/lib/api/scopes';

const DAY = 24 * 60 * 60 * 1000;
/** Allowed lifetimes in days; "never" = no expiry. */
const LIFETIMES = ['30', '90', '365', 'never'];
const MAX_KEYS = 20;

export type CreateKeyState = { key?: string; error?: string };

/** Returns the key once; afterwards only its hash exists. */
export async function createApiKey(
  _prev: CreateKeyState,
  form: FormData,
): Promise<CreateKeyState> {
  const { id: userId } = await requireUser();
  const name = String(form.get('name') ?? '').trim();
  const scope = String(form.get('scope') ?? '');
  const days = String(form.get('expires') ?? '');
  if (!name || name.length > 60)
    return { error: 'Name is required (up to 60 characters)' };
  if (!isScope(scope)) return { error: 'Choose what the key can do' };
  if (!LIFETIMES.includes(days)) return { error: 'Choose an expiry' };
  if ((await prisma.apiKey.count({ where: { userId } })) >= MAX_KEYS)
    return { error: `You have ${MAX_KEYS} keys already; revoke one first` };
  const { key, hash, prefix } = newApiKey();
  await prisma.apiKey.create({
    data: {
      userId: userId!,
      name,
      scope,
      hash,
      prefix,
      expiresAt:
        days === 'never' ? null : new Date(Date.now() + Number(days) * DAY),
    },
  });
  revalidatePath('/account');
  return { key };
}

/** Takes effect immediately: the row is the only thing that makes the key valid. */
export async function revokeApiKey(id: number) {
  const { id: userId } = await requireUser();
  await prisma.apiKey.deleteMany({ where: { id, userId } });
  revalidatePath('/account');
}
