import { seedTaxonomy } from '~/infra/database/seed-taxonomy';

describe('seedTaxonomy', () => {
  it('is exported for idempotent seeding', () => {
    expect(typeof seedTaxonomy).toBe('function');
  });
});
