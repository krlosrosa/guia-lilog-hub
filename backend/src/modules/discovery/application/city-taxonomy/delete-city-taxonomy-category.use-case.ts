import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type DeleteCityTaxonomyCategoryInput = {
  cityId: string;
  actor: DiscoveryActor;
  id: string;
};

export type DeleteCityTaxonomyCategoryOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | {
      success: false;
      reason: typeof DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON;
    };

@Injectable()
export class DeleteCityTaxonomyCategoryUseCase extends AbstractUseCase<
  DeleteCityTaxonomyCategoryInput,
  DeleteCityTaxonomyCategoryOutput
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
    input: DeleteCityTaxonomyCategoryInput,
  ): Promise<DeleteCityTaxonomyCategoryOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const existing = await this.cityTaxonomyRepository.findScopedCategory(
      input.id,
      input.cityId,
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const editable = this.cityTaxonomyScopeService.assertEditable(
      existing,
      input.cityId,
    );
    if (!editable.success) {
      return { success: false, reason: editable.reason };
    }

    const dependencies =
      await this.cityTaxonomyRepository.countCityDependencies(
        'CATEGORY',
        input.id,
        input.cityId,
      );
    if (dependencies.children > 0 || dependencies.establishments > 0) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
      };
    }

    const deleted = await this.cityTaxonomyRepository.deleteLocalCategory(
      input.id,
      input.cityId,
    );
    if (!deleted) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const staleCount =
      await this.taxonomyInvalidationService.invalidateCategorySubtree(
        input.id,
        input.cityId,
      );

    return { success: true, staleCount };
  }
}
