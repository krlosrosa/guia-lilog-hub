import './scripts/load-env.mjs';

import { defineConfig } from 'drizzle-kit';

const migrationDatabaseUrl = (
  process.env.DATABASE_MIGRATE_URL ??
  process.env.DATABASE_URL ??
  ''
).replace('-pooler.', '.');

export default defineConfig({
  schema: './src/core/database/schema/index.ts',
  out: './src/core/database/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: migrationDatabaseUrl,
  },
  casing: 'snake_case',
});
