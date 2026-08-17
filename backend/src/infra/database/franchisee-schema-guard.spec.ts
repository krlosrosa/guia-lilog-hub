import {
  evaluateFranchiseeSchemaCheck,
  FRANCHISE_DB_SCHEMA,
  FRANCHISEE_SCHEMA_MIGRATE_HINT,
} from '~/infra/database/franchisee-schema-guard';

describe('evaluateFranchiseeSchemaCheck', () => {
  it('returns ok when both franchisee tables exist', () => {
    expect(
      evaluateFranchiseeSchemaCheck(['franchisees', 'franchisee_cities']),
    ).toEqual({ ok: true });
  });

  it('returns missing tables and migrate hint when schema is incomplete', () => {
    expect(evaluateFranchiseeSchemaCheck(['franchisees'])).toEqual({
      ok: false,
      missingTables: ['franchisee_cities'],
      hint: FRANCHISEE_SCHEMA_MIGRATE_HINT,
    });
  });

  it('returns all missing tables when none exist', () => {
    const result = evaluateFranchiseeSchemaCheck([]);

    expect(result).toEqual({
      ok: false,
      missingTables: ['franchisees', 'franchisee_cities'],
      hint: FRANCHISEE_SCHEMA_MIGRATE_HINT,
    });
  });

  it('uses franchise schema for database introspection', () => {
    expect(FRANCHISE_DB_SCHEMA).toBe('franchise');
  });
});
