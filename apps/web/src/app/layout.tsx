import './globals.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { auth, signOut } from '@/auth';

export const metadata = { title: 'Домашняя бухгалтерия' };

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  return (
    <html lang="ru">
      <body>
        {session?.user && (
          <header>
            <nav>
              <Link href="/">Обзор</Link>
              <Link href="/expenses">Траты</Link>
              <Link href="/incomes">Доходы</Link>
            </nav>
            <span className="muted">{session.user.email}</span>
            <form
              action={async () => {
                'use server';
                await signOut({ redirectTo: '/login' });
              }}
            >
              <button type="submit">Выйти</button>
            </form>
          </header>
        )}
        <main>{children}</main>
      </body>
    </html>
  );
}
