import './globals.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { auth, signOut } from '@/auth';

export const metadata: Metadata = {
  title: 'Домашняя бухгалтерия',
  applicationName: 'Бухгалтерия',
  appleWebApp: {
    capable: true,
    title: 'Бухгалтерия',
    statusBarStyle: 'default',
  },
  icons: { icon: '/icons/192', apple: '/icons/180' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#2f6f4f' },
    { media: '(prefers-color-scheme: dark)', color: '#151514' },
  ],
};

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
              <Link href="/reports">Отчёты</Link>
              <Link href="/projects">Проекты</Link>
              <Link href="/categories">Категории</Link>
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
