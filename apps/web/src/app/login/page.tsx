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
      <h1 style={{ marginTop: 0 }}>Домашняя бухгалтерия</h1>
      {error && (
        <p style={{ color: 'crimson' }}>Вход не разрешён для этого аккаунта.</p>
      )}
      {provider('google', 'Войти через Google')}
      {provider('yandex', 'Войти через Яндекс')}
    </div>
  );
}
