import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import '../scripts/load-env.mjs';
import pg from 'pg';

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDir = join(backendRoot, 'src/core/database/migrations');

function migrationHash(filename) {
  return createHash('sha256').update(readFileSync(join(migrationsDir, filename), 'utf8')).digest('hex');
}

const ENUM_MIGRATION = {
  tag: '0026_extraction_template_proposed',
  file: '0026_extraction_template_proposed.sql',
  createdAt: '1787100000000',
  enumSchema: 'cinema',
  enumType: 'extraction_template_status',
  enumValue: 'PROPOSED',
};

const url = (process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL ?? '').replace(
  '-pooler.',
  '.',
);

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  const hash = migrationHash(ENUM_MIGRATION.file);
  const recorded = await client.query(
    'SELECT 1 FROM drizzle.__drizzle_migrations WHERE created_at = $1',
    [ENUM_MIGRATION.createdAt],
  );

  if (recorded.rowCount === 0) {
    const enumExists = await client.query(
      `SELECT 1
       FROM pg_enum e
       JOIN pg_type t ON e.enumtypid = t.oid
       JOIN pg_namespace n ON t.typnamespace = n.oid
       WHERE n.nspname = $1 AND t.typname = $2 AND e.enumlabel = $3`,
      [ENUM_MIGRATION.enumSchema, ENUM_MIGRATION.enumType, ENUM_MIGRATION.enumValue],
    );

    if (enumExists.rowCount === 0) {
      console.log(`Applying ${ENUM_MIGRATION.tag} (enum value must commit before index)...`);
      await client.query(
        `ALTER TYPE "${ENUM_MIGRATION.enumSchema}"."${ENUM_MIGRATION.enumType}" ADD VALUE '${ENUM_MIGRATION.enumValue}'`,
      );
    } else {
      console.log(`Enum value ${ENUM_MIGRATION.enumValue} already exists`);
    }

    await client.query(
      'INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)',
      [hash, ENUM_MIGRATION.createdAt],
    );
    console.log(`Recorded ${ENUM_MIGRATION.tag}`);
  }
} finally {
  await client.end();
}

execSync('drizzle-kit migrate', { stdio: 'inherit', cwd: backendRoot });
