import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import {
  DiscoverySearchFacadeImpl,
} from '~/modules/discovery/application/facades/discovery-search.facade';
import { SearchEstablishmentsUseCase } from '~/modules/discovery/application/search-establishments.use-case';
import { DISCOVERY_NO_RELEVANT_RESULTS_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';

describe('DiscoverySearchFacadeImpl', () => {
  let facade: DiscoverySearchFacadeImpl;
  let execute: ReturnType<typeof vi.fn>;
  let listCategoryAvailability: ReturnType<typeof vi.fn>;
  let configGet: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    execute = vi.fn();
    listCategoryAvailability = vi.fn();
    configGet = vi.fn((key: string, defaultValue?: unknown) => {
      const overrides: Record<string, unknown> = {
        SEMANTIC_SEARCH_MIN_SIMILARITY: 0.35,
        SEMANTIC_SEARCH_CANDIDATE_LIMIT: 50,
        SEMANTIC_SEARCH_WEIGHT_SIMILARITY: 0.5,
        SEMANTIC_SEARCH_WEIGHT_RATING: 0.2,
        SEMANTIC_SEARCH_WEIGHT_PROXIMITY: 0.2,
        SEMANTIC_SEARCH_WEIGHT_OPEN_NOW: 0.1,
        BILLING_VITRINE_GATE_ENABLED: false,
      };

      return key in overrides ? overrides[key] : defaultValue;
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        DiscoverySearchFacadeImpl,
        {
          provide: SearchEstablishmentsUseCase,
          useValue: { execute },
        },
        {
          provide: SemanticIndexRepository,
          useValue: { listCategoryAvailability },
        },
        {
          provide: ConfigService,
          useValue: { get: configGet },
        },
      ],
    }).compile();

    facade = moduleRef.get(DiscoverySearchFacadeImpl);
  });

  it('maps ranked search items and returns effective params', async () => {
    execute.mockResolvedValue({
      success: true,
      items: [
        {
          establishmentId: 'est-1',
          name: 'Barbearia',
          slug: 'barbearia',
          neighborhood: 'Centro',
          similarity: 0.8,
          score: 0.75,
          signals: {
            similarity: 0.8,
            rating: 0.8,
            proximity: 0.5,
            openNow: 1,
            completeness: 1,
          },
        },
      ],
    });

    const result = await facade.search({
      cityId: 'city-1',
      query: 'corte cabelo',
      limit: 5,
    });

    expect(execute).toHaveBeenCalledWith({
      cityId: 'city-1',
      query: 'corte cabelo',
      limit: 5,
    });
    expect(result.items).toEqual([
      {
        establishmentId: 'est-1',
        name: 'Barbearia',
        slug: 'barbearia',
        neighborhood: 'Centro',
        similarity: 0.8,
        score: 0.75,
        signals: {
          similarity: 0.8,
          rating: 0.8,
          proximity: 0.5,
          openNow: 1,
          completeness: 1,
        },
      },
    ]);
    expect(result.params).toEqual({
      minSimilarity: 0.35,
      weights: {
        similarity: 0.5,
        rating: 0.2,
        proximity: 0.2,
        openNow: 0.1,
      },
      candidateLimit: 50,
      billingVitrineGateEnabled: false,
    });
  });

  it('returns empty items with reason and params when search has no results', async () => {
    execute.mockResolvedValue({
      success: true,
      items: [],
      reason: DISCOVERY_NO_RELEVANT_RESULTS_REASON,
    });

    const result = await facade.search({
      cityId: 'city-1',
      query: 'zzxx',
      limit: 5,
    });

    expect(result.items).toEqual([]);
    expect(result.reason).toBe(DISCOVERY_NO_RELEVANT_RESULTS_REASON);
    expect(result.params.minSimilarity).toBe(0.35);
  });

  it('delegates listCityCategoryAvailability with billing gate from config', async () => {
    listCategoryAvailability.mockResolvedValue([
      {
        categoryId: 'cat-1',
        name: 'Barbearia',
        slug: 'barbearia',
        establishmentCount: 3,
      },
    ]);

    const result = await facade.listCityCategoryAvailability('city-1');

    expect(listCategoryAvailability).toHaveBeenCalledWith({
      cityId: 'city-1',
      applyBillingVitrineGate: false,
    });
    expect(result).toEqual([
      {
        categoryId: 'cat-1',
        name: 'Barbearia',
        slug: 'barbearia',
        establishmentCount: 3,
      },
    ]);
  });
});
