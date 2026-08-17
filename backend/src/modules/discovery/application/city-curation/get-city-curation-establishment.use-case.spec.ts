import { GetCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/get-city-curation-establishment.use-case';
import type { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import type { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_CURATION_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { InMemoryCityScopePort } from '~/testing/fakes/in-memory-city-scope.port';

describe('GetCityCurationEstablishmentUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityA = 'city-a';
  const cityB = 'city-b';
  const establishmentId = 'est-1';

  let cityScopePort: InMemoryCityScopePort;
  let curationRepository: { findCurationDetail: ReturnType<typeof vi.fn> };
  let cityTaxonomyRepository: {
    listEffectiveCategories: ReturnType<typeof vi.fn>;
    listEffectiveAttributes: ReturnType<typeof vi.fn>;
  };
  let useCase: GetCityCurationEstablishmentUseCase;

  beforeEach(() => {
    cityScopePort = new InMemoryCityScopePort();
    curationRepository = {
      findCurationDetail: vi.fn(),
    };
    cityTaxonomyRepository = {
      listEffectiveCategories: vi.fn(),
      listEffectiveAttributes: vi.fn(),
    };

    useCase = new GetCityCurationEstablishmentUseCase(
      cityScopePort as unknown as CityScopePort,
      curationRepository as unknown as CurationRepository,
      cityTaxonomyRepository as unknown as CityTaxonomyRepository,
    );
  });

  it('returns detail with effective taxonomy options for the city', async () => {
    cityScopePort.authorize(actor, [cityA]);
    curationRepository.findCurationDetail.mockResolvedValue({
      establishmentId,
      cityId: cityA,
      name: 'Barbearia',
      slug: 'barbearia',
      cityName: 'Campinas',
      categoryId: null,
      categoryName: null,
      profile: null,
      attributes: [],
      indexStatus: 'INDEXED',
    });
    cityTaxonomyRepository.listEffectiveCategories.mockResolvedValue({
      data: [
        {
          id: 'cat-local',
          name: 'Açaí de tigela',
          parentId: 'cat-root',
          scope: 'LOCAL',
        },
      ],
      meta: { page: 1, limit: 500, total: 1, totalPages: 1 },
    });
    cityTaxonomyRepository.listEffectiveAttributes.mockResolvedValue({
      data: [{ id: 'attr-1', name: 'Wi-Fi', scope: 'GLOBAL' }],
      meta: { page: 1, limit: 500, total: 1, totalPages: 1 },
    });

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.categoryOptions).toEqual([
        {
          id: 'cat-local',
          name: 'Açaí de tigela',
          parentId: 'cat-root',
          scope: 'LOCAL',
        },
      ]);
      expect(result.attributeOptions).toEqual([
        { id: 'attr-1', name: 'Wi-Fi', scope: 'GLOBAL' },
      ]);
    }
  });

  it('rejects establishment from another city even with authorized cityId query', async () => {
    cityScopePort.authorize(actor, [cityA, cityB]);
    curationRepository.findCurationDetail.mockResolvedValue({
      establishmentId,
      cityId: cityB,
      name: 'Restaurante',
      slug: 'restaurante',
      cityName: 'São Paulo',
      categoryId: null,
      categoryName: null,
      profile: null,
      attributes: [],
      indexStatus: null,
    });

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
    });
    expect(cityTaxonomyRepository.listEffectiveCategories).not.toHaveBeenCalled();
  });

  it('returns not found when establishment does not exist', async () => {
    cityScopePort.authorize(actor, [cityA]);
    curationRepository.findCurationDetail.mockResolvedValue(null);

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_CURATION_NOT_FOUND_REASON,
    });
  });
});
