import { redirect } from 'next/navigation';
import { auth, signIn } from '@/auth';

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
          {error === 'AccessDenied'
            ? 'This account is not allowed to sign in.'
            : error === 'Configuration'
              ? 'Sign-in is not configured on the server yet. Check the app logs.'
              : `Sign-in failed (${error}). Please try again.`}
        </p>
      )}
      {provider('google', 'Sign in with Google')}
      {provider('yandex', 'Sign in with Yandex')}
    </div>
  );
}
