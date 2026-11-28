import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import Yandex from 'next-auth/providers/yandex';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@homeaccounting/db';
import { DUMMY_HASH, verifyPassword } from '@homeaccounting/db/password';
import { clearFailures, isLocked, recordFailure } from '@/lib/rate-limit';

const allowed = (process.env.ALLOWED_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const isAllowed = (email?: string | null) =>
  !!email && allowed.includes(email.toLowerCase());

class TooManyAttempts extends CredentialsSignin {
  code = 'locked';
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Credentials login requires JWT sessions; OAuth users/accounts are still stored via the adapter.
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
  providers: [
    Google,
    Yandex,
    Credentials({
      credentials: { email: { type: 'email' }, password: { type: 'password' } },
      async authorize(credentials) {
        const email = String(credentials?.email ?? '')
          .trim()
          .toLowerCase();
        const password = String(credentials?.password ?? '');
        if (!email || !password) return null;
        if (isLocked(email)) throw new TooManyAttempts();
        const user = await prisma.user.findUnique({ where: { email } });
        // Always run scrypt so response time doesn't reveal whether the user exists.
        const ok = await verifyPassword(
          password,
          user?.passwordHash ?? DUMMY_HASH,
        );
        if (!user || !user.passwordHash || !ok) {
          recordFailure(email);
          return null;
        }
        clearFailures(email);
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
  pages: { signIn: '/login', error: '/login' },
  callbacks: {
    // Financial data: only explicitly allowed emails may sign in (OAuth and password alike).
    signIn({ user }) {
      return isAllowed(user.email);
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id || !isAllowed(session.user.email)) {
    const { redirect } = await import('next/navigation');
    redirect('/login');
  }
  return session!.user!;
}
