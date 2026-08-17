import type { Pool } from 'pg';

/** PostgreSQL schema for franchise domain tables. */
export const FRANCHISE_DB_SCHEMA = 'franchise';

/** Tables introduced by migration 0002_franchisees (now in franchise schema). */
export const FRANCHISEE_SCHEMA_TABLES = [
  'franchisees',
  'franchisee_cities',
] as const;

export type FranchiseeSchemaCheckResult =
  | { ok: true }
  | { ok: false; missingTables: string[]; hint: string };

export const FRANCHISEE_SCHEMA_MIGRATE_HINT =
  'Run `npm run db:migrate` in backend/ to apply pending migrations (e.g. 0005_domain_schemas).';

export function evaluateFranchiseeSchemaCheck(
  existingTables: readonly string[],
): FranchiseeSchemaCheckResult {
  const existing = new Set(existingTables);
  const missingTables = FRANCHISEE_SCHEMA_TABLES.filter(
    (table) => !existing.has(table),
  );

  if (missingTables.length === 0) {
    return { ok: true };
  }

  return {
    ok: false,
    missingTables: [...missingTables],
    hint: FRANCHISEE_SCHEMA_MIGRATE_HINT,
  };
}

export async function queryFranchiseSchemaTables(pool: Pool): Promise<string[]> {
  const result = await pool.query<{ table_name: string }>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = $1
       AND table_name = ANY($2::text[])`,
    [FRANCHISE_DB_SCHEMA, FRANCHISEE_SCHEMA_TABLES],
  );

  return result.rows.map((row) => row.table_name);
}

export async function checkFranchiseeSchema(
  pool: Pool,
): Promise<FranchiseeSchemaCheckResult> {
  const tables = await queryFranchiseSchemaTables(pool);
  return evaluateFranchiseeSchemaCheck(tables);
}
