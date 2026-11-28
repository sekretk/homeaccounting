import { redirect } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import {
  hashPassword,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from '@homeaccounting/db/password';
import { requireUser } from '@/auth';

export const dynamic = 'force-dynamic';

const MESSAGES: Record<string, string> = {
  saved: 'Password saved. You can now sign in with email and password.',
  mismatch: 'The new passwords do not match.',
  short: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  current: 'Current password is wrong.',
};

async function setPassword(form: FormData) {
  'use server';
  const { id } = await requireUser();
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  const next = String(form.get('password') ?? '');
  if (next !== String(form.get('confirm') ?? ''))
    redirect('/account?m=mismatch');
  if (next.length < MIN_PASSWORD_LENGTH) redirect('/account?m=short');
  // Changing an existing password requires the current one.
  if (
    user.passwordHash &&
    !(await verifyPassword(
      String(form.get('current') ?? ''),
      user.passwordHash,
    ))
  )
    redirect('/account?m=current');
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(next) },
  });
  redirect('/account?m=saved');
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { id } = await requireUser();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id },
    include: { accounts: { select: { provider: true } } },
  });
  const { m } = await searchParams;
  return (
    <>
      <h1>Account</h1>
      <div className="card">
        <p>
          <b>{user.email}</b>
        </p>
        <p className="muted">
          Sign-in methods:{' '}
          {[
            ...user.accounts.map((a) => a.provider),
            ...(user.passwordHash ? ['password'] : []),
          ].join(', ') || '—'}
        </p>
      </div>
      <form
        action={setPassword}
        className="card"
        style={{ display: 'grid', gap: 8, maxWidth: 360 }}
      >
        <h2 style={{ margin: 0 }}>
          {user.passwordHash ? 'Change password' : 'Set a password'}
        </h2>
        {m && (
          <p style={{ color: m === 'saved' ? 'var(--accent)' : 'crimson' }}>
            {MESSAGES[m]}
          </p>
        )}
        {user.passwordHash && (
          <input
            name="current"
            type="password"
            placeholder="Current password"
            autoComplete="current-password"
            required
          />
        )}
        <input
          name="email"
          type="email"
          value={user.email ?? ''}
          autoComplete="username"
          readOnly
          hidden
        />
        <input
          name="password"
          type="password"
          placeholder={`New password (min ${MIN_PASSWORD_LENGTH})`}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
        <input
          name="confirm"
          type="password"
          placeholder="Repeat new password"
          autoComplete="new-password"
          required
        />
        <button type="submit">Save password</button>
      </form>
    </>
  );
}
