import './globals.css';
import type { ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { auth, signOut } from '@/auth';
import { AppShell } from '@/components/app-shell';
import { cn } from '@/lib/utils';

// Cyrillic subset: categories, projects and descriptions are in Russian.
const geist = Geist({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-sans',
});
const geistMono = Geist_Mono({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-mono',
});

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
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

async function doSignOut() {
  'use server';
  await signOut({ redirectTo: '/login' });
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  return (
    <html
      lang="en"
      className={cn(
        'font-sans antialiased',
        geist.variable,
        geistMono.variable,
      )}
      suppressHydrationWarning
    >
      <head>
        {/* Follow the OS light/dark setting (shadcn themes switch on the .dark class). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(()=>{const m=matchMedia('(prefers-color-scheme: dark)');const a=()=>document.documentElement.classList.toggle('dark',m.matches);a();m.addEventListener('change',a)})()",
          }}
        />
      </head>
      <body>
        {session?.user ? (
          <AppShell email={session.user.email ?? ''} signOut={doSignOut}>
            {children}
          </AppShell>
        ) : (
          <main className="min-h-dvh bg-muted/30">{children}</main>
        )}
      </body>
    </html>
  );
}
