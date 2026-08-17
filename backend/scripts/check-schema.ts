import './load-env.mjs';

import { Pool } from 'pg';

import {
  checkFranchiseeSchema,
  FRANCHISE_DB_SCHEMA,
  FRANCHISEE_SCHEMA_MIGRATE_HINT,
} from '~/infra/database/franchisee-schema-guard';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.warn(
      'DATABASE_URL not set — skipping franchisee schema check (copy backend/.env.local.example).',
    );
    return;
  }

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    const result = await checkFranchiseeSchema(pool);

    if (!result.ok) {
      console.error(
        `Missing ${FRANCHISE_DB_SCHEMA} schema tables: ${result.missingTables.join(', ')}`,
      );
      console.error(result.hint ?? FRANCHISEE_SCHEMA_MIGRATE_HINT);
      process.exitCode = 1;
      return;
    }

    console.log('Franchisee schema check: OK');
  } finally {
    await pool.end();
  }
}

void main();
