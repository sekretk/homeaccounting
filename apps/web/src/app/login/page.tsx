import { redirect } from 'next/navigation';
import { AuthError, CredentialsSignin } from 'next-auth';
import { auth, signIn } from '@/auth';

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
      redirectTo: '/',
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

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if ((await auth())?.user) redirect('/');
  const { error } = await searchParams;
  const provider = (id: string, label: string) => (
    <form
      action={async () => {
        'use server';
        await signIn(id, { redirectTo: '/' });
      }}
    >
      <button type="submit" style={{ width: '100%', marginTop: 8 }}>
        {label}
      </button>
    </form>
  );
  return (
    <div className="card" style={{ maxWidth: 360, margin: '15vh auto' }}>
      <h1 style={{ marginTop: 0 }}>Home Accounting</h1>
      {error && (
        <p style={{ color: 'crimson' }}>
          {MESSAGES[error] ?? `Sign-in failed (${error}). Please try again.`}
        </p>
      )}
      <form action={passwordLogin} style={{ display: 'grid', gap: 8 }}>
        <input
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="username"
          required
        />
        <input
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          required
        />
        <button type="submit">Sign in</button>
      </form>
      <p className="muted" style={{ textAlign: 'center', margin: '16px 0 0' }}>
        or
      </p>
      {provider('google', 'Sign in with Google')}
      {provider('yandex', 'Sign in with Yandex')}
    </div>
  );
}
