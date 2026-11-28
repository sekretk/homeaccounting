import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  transpilePackages: ['@homeaccounting/db'],
  serverExternalPackages: ['pg', '@prisma/adapter-pg'],
};
export default config;
