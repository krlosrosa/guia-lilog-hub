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
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type DeleteCityTaxonomyAttributeInput = {
  actor: DiscoveryActor;
  cityId: string;
  id: string;
};

export type DeleteCityTaxonomyAttributeOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON };

@Injectable()
export class DeleteCityTaxonomyAttributeUseCase extends AbstractUseCase<
  DeleteCityTaxonomyAttributeInput,
  DeleteCityTaxonomyAttributeOutput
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
    input: DeleteCityTaxonomyAttributeInput,
  ): Promise<DeleteCityTaxonomyAttributeOutput> {
    const denied = await assertCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const existing = await this.cityTaxonomyRepository.findScopedAttribute(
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
      return editable;
    }

    const dependencies = await this.cityTaxonomyRepository.countCityDependencies(
      'ATTRIBUTE',
      input.id,
      input.cityId,
    );
    if (dependencies.children > 0 || dependencies.establishments > 0) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
      };
    }

    const deleted = await this.cityTaxonomyRepository.deleteLocalAttribute(
      input.id,
      input.cityId,
    );
    if (!deleted) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const staleCount = await this.taxonomyInvalidationService.invalidateAttribute(
      input.id,
      input.cityId,
    );

    return { success: true, staleCount };
  }
}
