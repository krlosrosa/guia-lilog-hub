import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type SetCityTaxonomyAttributeCategoriesInput = {
  actor: DiscoveryActor;
  cityId: string;
  attributeId: string;
  categoryIds: string[];
};

export type SetCityTaxonomyAttributeCategoriesOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_LINK_SCOPE_REASON };

@Injectable()
export class SetCityTaxonomyAttributeCategoriesUseCase extends AbstractUseCase<
  SetCityTaxonomyAttributeCategoriesInput,
  SetCityTaxonomyAttributeCategoriesOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly cityTaxonomyScopeService: CityTaxonomyScopeService,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: SetCityTaxonomyAttributeCategoriesInput,
  ): Promise<SetCityTaxonomyAttributeCategoriesOutput> {
    const denied = await assertCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const attribute = await this.cityTaxonomyRepository.findScopedAttribute(
      input.attributeId,
      input.cityId,
    );
    if (!attribute) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const uniqueCategoryIds = [...new Set(input.categoryIds)];

    for (const categoryId of uniqueCategoryIds) {
      const category = await this.cityTaxonomyRepository.findScopedCategory(
        categoryId,
        input.cityId,
      );
      if (!category) {
        return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
      }

      const linkScope = this.cityTaxonomyScopeService.assertLinkScope(
        category,
        attribute,
        input.cityId,
      );
      if (!linkScope.success) {
        return linkScope;
      }
    }

    await this.cityTaxonomyRepository.setLocalAttributeCategories(
      input.attributeId,
      input.cityId,
      uniqueCategoryIds,
    );

    const staleCount = await this.taxonomyInvalidationService.invalidateAttribute(
      input.attributeId,
      input.cityId,
    );

    return { success: true, staleCount };
  }
}
