/**
 * Create a user or set/replace their password (for email+password login).
 *
 *   DATABASE_URL=... npm run user:password -- you@example.com
 *
 * Prompts for the password without echoing it. The email must also be in ALLOWED_EMAILS to sign in.
 */
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { prisma } from '../src/index.ts';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/password.ts';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('usage: npm run user:password -- <email>');
  process.exit(1);
}

let muted = false;
const out = new Writable({
  write(chunk, enc, cb) {
    if (!muted) process.stdout.write(chunk, enc);
    cb();
  },
});
const rl = createInterface({
  input: process.stdin,
  output: out,
  terminal: true,
});
const ask = (q: string) =>
  new Promise<string>((resolve) => {
    process.stdout.write(q);
    muted = true;
    rl.question('', (a) => {
      muted = false;
      process.stdout.write('\n');
      resolve(a);
    });
  });

const password = await ask(
  `New password for ${email} (min ${MIN_PASSWORD_LENGTH} chars): `,
);
const again = await ask('Repeat: ');
rl.close();
if (password !== again) {
  console.error('Passwords do not match');
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const user = await prisma.user.upsert({
  where: { email },
  create: { email, passwordHash },
  update: { passwordHash },
});
console.log(`Password set for ${user.email}`);
await prisma.$disconnect();
