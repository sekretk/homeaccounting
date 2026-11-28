import { defineConfig } from 'prisma/config';

// Local dev: pick up the repo-root .env (absent in CI/production, where env vars are set directly).
try {
  process.loadEnvFile('../../.env');
} catch {}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
