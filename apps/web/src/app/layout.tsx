import './globals.css';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { auth, signOut } from '@/auth';

export const metadata: Metadata = {
  title: 'Home Accounting',
  applicationName: 'Accounting',
  appleWebApp: {
    capable: true,
    title: 'Accounting',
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
    <html lang="en">
      <body>
        {session?.user && (
          <header>
            <nav>
              <Link href="/">Overview</Link>
              <Link href="/expenses">Expenses</Link>
              <Link href="/incomes">Incomes</Link>
              <Link href="/reports">Reports</Link>
              <Link href="/projects">Projects</Link>
              <Link href="/categories">Categories</Link>
            </nav>
            <Link href="/account" className="muted">
              {session.user.email}
            </Link>
            <form
              action={async () => {
                'use server';
                await signOut({ redirectTo: '/login' });
              }}
            >
              <button type="submit">Sign out</button>
            </form>
          </header>
        )}
        <main>{children}</main>
      </body>
    </html>
  );
}
