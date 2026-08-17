import { Test } from '@nestjs/testing';

import { CreateCityTaxonomySynonymUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-synonym.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  CityTaxonomySynonymDuplicateError,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

describe('CreateCityTaxonomySynonymUseCase', () => {
  let useCase: CreateCityTaxonomySynonymUseCase;
  let findScopedCategory: ReturnType<typeof vi.fn>;
  let createLocalSynonym: ReturnType<typeof vi.fn>;
  let markStaleByCategoryIds: ReturnType<typeof vi.fn>;

  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const targetId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  beforeEach(async () => {
    findScopedCategory = vi.fn().mockResolvedValue({ id: targetId });
    createLocalSynonym = vi.fn();
    markStaleByCategoryIds = vi.fn().mockResolvedValue(1);

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateCityTaxonomySynonymUseCase,
        TaxonomyInvalidationService,
        {
          provide: CityScopePort,
          useValue: {
            canAccessCity: vi.fn().mockResolvedValue(true),
          },
        },
        {
          provide: CityTaxonomyRepository,
          useValue: {
            findScopedCategory,
            createLocalSynonym,
          },
        },
        {
          provide: TaxonomyAdminRepository,
          useValue: {
            listDescendantCategoryIds: vi.fn().mockResolvedValue([]),
          },
        },
        {
          provide: CurationRepository,
          useValue: {
            markStaleByCategoryIds,
            markStaleByAttributeId: vi.fn(),
            markStaleByEstablishmentIds: vi.fn(),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(CreateCityTaxonomySynonymUseCase);
  });

  it('returns duplicate reason when term already exists in the city', async () => {
    createLocalSynonym.mockRejectedValue(new CityTaxonomySynonymDuplicateError());

    const result = await useCase.execute({
      actor,
      cityId,
      kind: 'CATEGORY',
      targetId,
      term: 'Padoca',
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
    });
  });

  it('creates synonym and returns staleCount scoped to city', async () => {
    createLocalSynonym.mockResolvedValue({
      id: 'syn-1',
      kind: 'CATEGORY',
      targetId,
      targetName: 'Padaria',
      term: 'Padoca',
      scope: 'LOCAL',
      cityId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await useCase.execute({
      actor,
      cityId,
      kind: 'CATEGORY',
      targetId,
      term: 'Padoca',
    });

    expect(result).toEqual({
      success: true,
      synonym: expect.objectContaining({ term: 'Padoca', cityId }),
      staleCount: 1,
    });
    expect(markStaleByCategoryIds).toHaveBeenCalledWith([targetId], cityId);
  });
});
