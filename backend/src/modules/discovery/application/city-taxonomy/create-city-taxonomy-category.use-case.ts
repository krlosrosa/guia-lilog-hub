import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type ScopedCategoryRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type CreateCityTaxonomyCategoryInput = {
  cityId: string;
  actor: DiscoveryActor;
  parentId?: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type CreateCityTaxonomyCategoryOutput =
  | { success: true; category: ScopedCategoryRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_CROSS_CITY_REASON };

@Injectable()
export class CreateCityTaxonomyCategoryUseCase extends AbstractUseCase<
  CreateCityTaxonomyCategoryInput,
  CreateCityTaxonomyCategoryOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly cityTaxonomyScopeService: CityTaxonomyScopeService,
  ) {
    super();
  }

  async execute(
    input: CreateCityTaxonomyCategoryInput,
  ): Promise<CreateCityTaxonomyCategoryOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const slug = normalizeTaxonomySlug(input.slug);
    const parentId = input.parentId ?? null;

    const duplicateSlug =
      await this.cityTaxonomyRepository.findLocalCategoryBySlug(
        input.cityId,
        slug,
      );
    if (duplicateSlug) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    if (parentId) {
      const parent = await this.cityTaxonomyRepository.findScopedCategory(
        parentId,
        input.cityId,
      );
      if (!parent) {
        const nativeCityId =
          await this.cityTaxonomyRepository.findCategoryNativeCityId(parentId);

        if (nativeCityId === undefined) {
          return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
        }

        if (nativeCityId !== null && nativeCityId !== input.cityId) {
          return { success: false, reason: DISCOVERY_TAXONOMY_CROSS_CITY_REASON };
        }

        return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
      }

      const parentScope = this.cityTaxonomyScopeService.assertParentScope(
        parent,
        input.cityId,
      );
      if (!parentScope.success) {
        return { success: false, reason: parentScope.reason };
      }
    }

    const category = await this.cityTaxonomyRepository.createLocalCategory(
      input.cityId,
      {
        parentId,
        slug,
        name: input.name.trim(),
        legacyEnum: input.legacyEnum ?? null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
      },
    );

    return { success: true, category, staleCount: 0 };
  }
}
