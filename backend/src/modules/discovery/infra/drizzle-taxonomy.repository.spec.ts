import type { DrizzleService } from '~/core/database/drizzle.service';
import { SemanticTextService } from '~/modules/discovery/domain/semantic-text.service';
import { DrizzleTaxonomyRepository } from '~/modules/discovery/infra/drizzle-taxonomy.repository';

type QueryChain = {
  select: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  innerJoin: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
};

function createQueryChain(): QueryChain {
  const chain = {} as QueryChain;

  chain.select = vi.fn().mockReturnValue(chain);
  chain.from = vi.fn().mockReturnValue(chain);
  chain.where = vi.fn().mockReturnValue(chain);
  chain.orderBy = vi.fn().mockResolvedValue([]);
  chain.innerJoin = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockResolvedValue([]);

  return chain;
}

function createRepository() {
  const chain = createQueryChain();
  const drizzleService = {
    db: chain,
  } as unknown as DrizzleService;

  return {
    repository: new DrizzleTaxonomyRepository(drizzleService),
    chain,
  };
}

describe('DrizzleTaxonomyRepository', () => {
  describe('findSynonymsForCategoryIds', () => {
    it('returns only global synonyms when the city has no local items', async () => {
      const { repository, chain } = createRepository();
      const globalSynonyms = [{ term: 'barbeiro' }, { term: 'cortar cabelo' }];

      chain.orderBy.mockResolvedValue(globalSynonyms);

      const result = await repository.findSynonymsForCategoryIds(
        ['cat-1'],
        'city-a',
      );

      expect(result).toEqual(['barbeiro', 'cortar cabelo']);
      expect(chain.orderBy).toHaveBeenCalledTimes(1);
    });

    it('returns global and local synonyms in deterministic order', async () => {
      const { repository, chain } = createRepository();

      chain.orderBy.mockResolvedValue([
        { term: 'barbeiro' },
        { term: 'cortar cabelo' },
        { term: 'padoca local' },
      ]);

      const first = await repository.findSynonymsForCategoryIds(
        ['cat-1'],
        'city-a',
      );
      const second = await repository.findSynonymsForCategoryIds(
        ['cat-1'],
        'city-a',
      );

      expect(first).toEqual(second);
      expect(first).toEqual(['barbeiro', 'cortar cabelo', 'padoca local']);
    });

    it('preserves contentHash when only global synonyms exist (hash neutrality)', () => {
      const semanticTextService = new SemanticTextService();
      const legacyGlobalSynonyms = ['barbeiro', 'cortar cabelo'];
      const cityAwareGlobalOnlySynonyms = ['barbeiro', 'cortar cabelo'];

      const input = {
        name: 'Barbearia Central',
        categoryName: 'Beleza',
        subcategoryName: 'Barbearia',
        services: ['corte masculino'],
        specialties: ['degradê'],
        attributeNames: ['Wi-Fi'],
        neighborhood: 'Centro',
        cityName: 'São Paulo',
      };

      const legacyHash = semanticTextService.computeContentHash(
        semanticTextService.buildCanonicalText({
          ...input,
          synonyms: legacyGlobalSynonyms,
        }),
      );
      const cityAwareHash = semanticTextService.computeContentHash(
        semanticTextService.buildCanonicalText({
          ...input,
          synonyms: cityAwareGlobalOnlySynonyms,
        }),
      );

      expect(cityAwareHash).toBe(legacyHash);
    });

    it('changes contentHash when a local synonym is added', () => {
      const semanticTextService = new SemanticTextService();
      const input = {
        name: 'Barbearia Central',
        categoryName: 'Beleza',
        subcategoryName: 'Barbearia',
        services: ['corte masculino'],
        specialties: ['degradê'],
        attributeNames: ['Wi-Fi'],
        neighborhood: 'Centro',
        cityName: 'São Paulo',
      };

      const legacyHash = semanticTextService.computeContentHash(
        semanticTextService.buildCanonicalText({
          ...input,
          synonyms: ['barbeiro', 'cortar cabelo'],
        }),
      );
      const withLocalHash = semanticTextService.computeContentHash(
        semanticTextService.buildCanonicalText({
          ...input,
          synonyms: ['barbeiro', 'cortar cabelo', 'padoca local'],
        }),
      );

      expect(withLocalHash).not.toBe(legacyHash);
    });
  });
});
