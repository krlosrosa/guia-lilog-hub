import { CreateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/create-city-taxonomy-category.use-case';
import { SetCityTaxonomyCategoryActivationUseCase } from '~/modules/discovery/application/city-taxonomy/set-city-taxonomy-category-activation.use-case';
import { UpdateCityTaxonomyCategoryUseCase } from '~/modules/discovery/application/city-taxonomy/update-city-taxonomy-category.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import type { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import type { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import type { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';
import { InMemoryCityScopePort } from '~/testing/fakes/in-memory-city-scope.port';

describe('City taxonomy category use cases', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const cityB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const globalCategoryId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  let cityScopePort: InMemoryCityScopePort;
  let cityTaxonomyRepository: {
    findLocalCategoryBySlug: ReturnType<typeof vi.fn>;
    findScopedCategory: ReturnType<typeof vi.fn>;
    createLocalCategory: ReturnType<typeof vi.fn>;
    updateLocalCategory: ReturnType<typeof vi.fn>;
    setActivation: ReturnType<typeof vi.fn>;
    countCityDependencies: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    cityScopePort = new InMemoryCityScopePort();
    cityTaxonomyRepository = {
      findLocalCategoryBySlug: vi.fn(),
      findScopedCategory: vi.fn(),
      createLocalCategory: vi.fn(),
      updateLocalCategory: vi.fn(),
      setActivation: vi.fn(),
      countCityDependencies: vi.fn(),
    };
  });

  describe('CreateCityTaxonomyCategoryUseCase', () => {
    let useCase: CreateCityTaxonomyCategoryUseCase;

    beforeEach(() => {
      useCase = new CreateCityTaxonomyCategoryUseCase(
        cityScopePort as unknown as CityScopePort,
        cityTaxonomyRepository as unknown as CityTaxonomyRepository,
        new CityTaxonomyScopeService(),
      );
    });

    it('rejects city outside franchisee scope', async () => {
      cityScopePort.authorize(actor, [cityA]);

      const result = await useCase.execute({
        cityId: cityB,
        actor,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela',
      });

      expect(result).toEqual({
        success: false,
        reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
      });
    });

    it('creates a local category when authorized', async () => {
      cityScopePort.authorize(actor, [cityA]);
      cityTaxonomyRepository.findLocalCategoryBySlug.mockResolvedValue(null);
      cityTaxonomyRepository.findScopedCategory.mockResolvedValue({
        id: globalCategoryId,
        scope: 'GLOBAL',
        cityId: null,
      });
      cityTaxonomyRepository.createLocalCategory.mockResolvedValue({
        id: 'local-1',
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela',
        scope: 'LOCAL',
        cityId: cityA,
        activeInCity: true,
      });

      const result = await useCase.execute({
        cityId: cityA,
        actor,
        parentId: globalCategoryId,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.staleCount).toBe(0);
      }
    });
  });

  describe('UpdateCityTaxonomyCategoryUseCase', () => {
    let useCase: UpdateCityTaxonomyCategoryUseCase;

    beforeEach(() => {
      useCase = new UpdateCityTaxonomyCategoryUseCase(
        cityScopePort as unknown as CityScopePort,
        cityTaxonomyRepository as unknown as CityTaxonomyRepository,
        new CityTaxonomyScopeService(),
        {
          listDescendantCategoryIds: vi.fn().mockResolvedValue([]),
        } as unknown as TaxonomyAdminRepository,
        new TaxonomyHierarchyService(),
        new TaxonomyInvalidationService(
          {
            listDescendantCategoryIds: vi.fn().mockResolvedValue([]),
          } as unknown as TaxonomyAdminRepository,
          {
            markStaleByCategoryIds: vi.fn(),
            markStaleByAttributeId: vi.fn(),
            markStaleByEstablishmentIds: vi.fn(),
          } as unknown as CurationRepository,
        ),
      );
    });

    it('rejects editing a global category', async () => {
      cityScopePort.authorize(actor, [cityA]);
      cityTaxonomyRepository.findScopedCategory.mockResolvedValue({
        id: globalCategoryId,
        scope: 'GLOBAL',
        cityId: null,
        slug: 'alimentacao',
        name: 'Alimentação',
        sortOrder: 0,
        isActive: true,
        parentId: null,
      });

      const result = await useCase.execute({
        cityId: cityA,
        actor,
        id: globalCategoryId,
        slug: 'alimentacao',
        name: 'Alimentação editada',
      });

      expect(result).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      });
    });
  });

  describe('SetCityTaxonomyCategoryActivationUseCase', () => {
    let useCase: SetCityTaxonomyCategoryActivationUseCase;

    beforeEach(() => {
      useCase = new SetCityTaxonomyCategoryActivationUseCase(
        cityScopePort as unknown as CityScopePort,
        cityTaxonomyRepository as unknown as CityTaxonomyRepository,
        new TaxonomyInvalidationService(
          {
            listDescendantCategoryIds: vi.fn().mockResolvedValue([]),
          } as unknown as TaxonomyAdminRepository,
          {
            markStaleByCategoryIds: vi.fn().mockResolvedValue(2),
            markStaleByAttributeId: vi.fn(),
            markStaleByEstablishmentIds: vi.fn(),
          } as unknown as CurationRepository,
        ),
      );
    });

    it('blocks deactivation when city has dependent establishments', async () => {
      cityScopePort.authorize(actor, [cityA]);
      cityTaxonomyRepository.findScopedCategory.mockResolvedValue({
        id: globalCategoryId,
        scope: 'GLOBAL',
        cityId: null,
        activeInCity: true,
      });
      cityTaxonomyRepository.countCityDependencies.mockResolvedValue({
        children: 0,
        establishments: 3,
      });

      const result = await useCase.execute({
        cityId: cityA,
        actor,
        id: globalCategoryId,
        isActive: false,
      });

      expect(result).toEqual({
        success: false,
        reason: DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
      });
    });
  });
});
