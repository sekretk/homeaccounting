import path from 'node:path';
import type { NextConfig } from 'next';

// Local dev: repo-root .env (not present in the Docker image).
try {
  process.loadEnvFile(path.join(__dirname, '../../.env'));
} catch {}

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  transpilePackages: ['@homeaccounting/db'],
  serverExternalPackages: ['pg', '@prisma/adapter-pg', 'exceljs'],
};
export default config;
