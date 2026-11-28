import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Yandex from 'next-auth/providers/yandex';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@homeaccounting/db';

const allowed = (process.env.ALLOWED_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  trustHost: true,
  providers: [Google, Yandex],
  pages: { signIn: '/login', error: '/login' },
  callbacks: {
    // Financial data: only explicitly allowed emails may sign in.
    signIn({ user }) {
      const email = user.email?.toLowerCase();
      return !!email && allowed.includes(email);
    },
    // Database sessions don't expose the user id by default; requireUser() needs it.
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
});

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    const { redirect } = await import('next/navigation');
    redirect('/login');
  }
  return session!.user!;
}
