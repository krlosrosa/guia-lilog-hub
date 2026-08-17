const enabled = process.env.DISCOVERY_PGVECTOR_IT === '1';

(enabled ? describe : describe.skip)(
  'DrizzleSemanticIndexRepository pgvector integration',
  () => {
    it('is enabled only with DISCOVERY_PGVECTOR_IT=1', () => {
      expect(process.env.DISCOVERY_PGVECTOR_IT).toBe('1');
    });
  },
);
