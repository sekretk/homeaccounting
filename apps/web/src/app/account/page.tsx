import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@homeaccounting/db';
import {
  hashPassword,
  MIN_PASSWORD_LENGTH,
  verifyPassword,
} from '@homeaccounting/db/password';
import { requireUser } from '@/auth';
import { PageHeader } from '@/components/app-shell';
import { SubmitButton } from '@/components/submit-button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiKeys } from './api-keys';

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
    include: {
      accounts: { select: { provider: true } },
      apiKeys: { orderBy: { id: 'desc' } },
    },
  });
  const { m } = await searchParams;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${host}`;
  const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
  const now = new Date();
  const methods = [
    ...user.accounts.map((a) => a.provider),
    ...(user.passwordHash ? ['password'] : []),
  ];
  return (
    <>
      <PageHeader title="Account" />
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{user.name ?? user.email}</CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Sign-in methods:</span>
            {methods.length
              ? methods.map((x) => (
                  <Badge key={x} variant="secondary">
                    {x}
                  </Badge>
                ))
              : '—'}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {user.passwordHash ? 'Change password' : 'Set a password'}
            </CardTitle>
            <CardDescription>
              Lets you sign in with email and password, besides Google/Yandex.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {m && (
              <Alert
                variant={m === 'saved' ? 'default' : 'destructive'}
                className="mb-4"
              >
                <AlertDescription>{MESSAGES[m]}</AlertDescription>
              </Alert>
            )}
            <form action={setPassword} className="grid gap-3">
              <input
                name="email"
                type="email"
                value={user.email ?? ''}
                autoComplete="username"
                readOnly
                hidden
              />
              {user.passwordHash && (
                <div className="grid gap-1.5">
                  <Label htmlFor="current">Current password</Label>
                  <Input
                    id="current"
                    name="current"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="confirm">Repeat new password</Label>
                <Input
                  id="confirm"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </div>
              <SubmitButton>Save password</SubmitButton>
            </form>
          </CardContent>
        </Card>
        <ApiKeys
          origin={origin}
          keys={user.apiKeys.map((k) => ({
            id: k.id,
            name: k.name,
            prefix: k.prefix,
            scope: k.scope,
            expires: day(k.expiresAt),
            expired: !!k.expiresAt && k.expiresAt <= now,
            lastUsed: day(k.lastUsedAt),
          }))}
        />
      </div>
    </>
  );
}
