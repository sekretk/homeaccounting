import { redirect } from 'next/navigation';
import { AuthError, CredentialsSignin } from 'next-auth';
import { CircleAlert } from 'lucide-react';
import { auth, signIn } from '@/auth';
import { SubmitButton } from '@/components/submit-button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

const MESSAGES: Record<string, string> = {
  AccessDenied: 'This account is not allowed to sign in.',
  Configuration:
    'Sign-in is not configured on the server yet. Check the app logs.',
  CredentialsSignin: 'Wrong email or password.',
  locked: 'Too many failed attempts. Try again in 15 minutes.',
};

async function passwordLogin(form: FormData) {
  'use server';
  try {
    await signIn('credentials', {
      email: form.get('email'),
      password: form.get('password'),
      redirectTo: '/expenses',
    });
  } catch (e) {
    // signIn() throws a redirect on success — only translate auth failures.
    if (e instanceof AuthError) {
      const code =
        e instanceof CredentialsSignin && e.code === 'locked'
          ? 'locked'
          : e.type;
      redirect(`/login?error=${encodeURIComponent(code)}`);
    }
    throw e;
  }
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"
    />
  </svg>
);
const YandexIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#FC3F1D" />
    <path
      fill="#fff"
      d="M13.32 6.2h-1.1c-2.02 0-3.08 1.02-3.08 2.53 0 1.7.73 2.5 2.24 3.52l1.24.84-3.58 5.34H6.4l3.22-4.78C7.76 12.33 6.72 11.1 6.72 8.93 6.72 6.21 8.62 4.36 12.2 4.36h3.56v13.8h-2.44V6.2z"
    />
  </svg>
);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if ((await auth())?.user) redirect('/');
  const { error } = await searchParams;
  const provider = (
    id: string,
    label: string,
    Icon: () => React.ReactElement,
  ) => (
    <form
      action={async () => {
        'use server';
        await signIn(id, { redirectTo: '/expenses' });
      }}
    >
      <SubmitButton variant="outline" className="w-full">
        <Icon />
        {label}
      </SubmitButton>
    </form>
  );
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-xl bg-primary text-2xl font-bold text-primary-foreground">
            ₽
          </div>
          <CardTitle className="text-xl">Home Accounting</CardTitle>
          <CardDescription>Sign in to continue</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {error && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {MESSAGES[error] ??
                  `Sign-in failed (${error}). Please try again.`}
              </AlertDescription>
            </Alert>
          )}
          <div className="grid gap-2">
            {provider('google', 'Continue with Google', GoogleIcon)}
            {provider('yandex', 'Continue with Yandex', YandexIcon)}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> or with email{' '}
            <Separator className="flex-1" />
          </div>
          <form action={passwordLogin} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email or username</Label>
              <Input
                id="email"
                name="email"
                type="text"
                autoComplete="username"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            <SubmitButton className="w-full">Sign in</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
