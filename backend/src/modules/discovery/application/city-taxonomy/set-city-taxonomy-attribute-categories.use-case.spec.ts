import { Test } from '@nestjs/testing';

import { SetCityTaxonomyAttributeCategoriesUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-attribute-categories.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

describe('SetCityTaxonomyAttributeCategoriesUseCase', () => {
  let useCase: SetCityTaxonomyAttributeCategoriesUseCase;
  let findScopedAttribute: ReturnType<typeof vi.fn>;
  let findScopedCategory: ReturnType<typeof vi.fn>;
  let setLocalAttributeCategories: ReturnType<typeof vi.fn>;
  let markStaleByAttributeId: ReturnType<typeof vi.fn>;

  const cityId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const globalCategory = {
    id: 'cat-global',
    scope: 'GLOBAL' as const,
    cityId: null,
  };
  const globalAttribute = {
    id: 'attr-global',
    scope: 'GLOBAL' as const,
    cityId: null,
  };
  const localAttribute = {
    id: 'attr-local',
    scope: 'LOCAL' as const,
    cityId,
  };

  beforeEach(async () => {
    findScopedAttribute = vi.fn();
    findScopedCategory = vi.fn();
    setLocalAttributeCategories = vi.fn();
    markStaleByAttributeId = vi.fn().mockResolvedValue(2);

    const moduleRef = await Test.createTestingModule({
      providers: [
        SetCityTaxonomyAttributeCategoriesUseCase,
        CityTaxonomyScopeService,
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
            findScopedAttribute,
            findScopedCategory,
            setLocalAttributeCategories,
          },
        },
        {
          provide: TaxonomyAdminRepository,
          useValue: {},
        },
        {
          provide: CurationRepository,
          useValue: {
            markStaleByAttributeId,
            markStaleByCategoryIds: vi.fn(),
            markStaleByEstablishmentIds: vi.fn(),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SetCityTaxonomyAttributeCategoriesUseCase);
  });

  it('rejects linking global attribute to global category', async () => {
    findScopedAttribute.mockResolvedValue(globalAttribute);
    findScopedCategory.mockResolvedValue(globalCategory);

    const result = await useCase.execute({
      actor,
      cityId,
      attributeId: globalAttribute.id,
      categoryIds: [globalCategory.id],
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
    });
    expect(setLocalAttributeCategories).not.toHaveBeenCalled();
  });

  it('allows linking local attribute to global category', async () => {
    findScopedAttribute.mockResolvedValue(localAttribute);
    findScopedCategory.mockResolvedValue(globalCategory);

    const result = await useCase.execute({
      actor,
      cityId,
      attributeId: localAttribute.id,
      categoryIds: [globalCategory.id],
    });

    expect(result).toEqual({ success: true, staleCount: 2 });
    expect(setLocalAttributeCategories).toHaveBeenCalledWith(
      localAttribute.id,
      cityId,
      [globalCategory.id],
    );
  });
});
