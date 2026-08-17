import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type ScopedAttributeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type ToggleCityTaxonomyAttributeStatusInput = {
  actor: DiscoveryActor;
  cityId: string;
  id: string;
  isActive: boolean;
};

export type ToggleCityTaxonomyAttributeStatusOutput =
  | { success: true; attribute: ScopedAttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON };

@Injectable()
export class ToggleCityTaxonomyAttributeStatusUseCase extends AbstractUseCase<
  ToggleCityTaxonomyAttributeStatusInput,
  ToggleCityTaxonomyAttributeStatusOutput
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
    input: ToggleCityTaxonomyAttributeStatusInput,
  ): Promise<ToggleCityTaxonomyAttributeStatusOutput> {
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

    if (!input.isActive) {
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
    }

    const attribute = await this.cityTaxonomyRepository.setLocalAttributeActive(
      input.id,
      input.cityId,
      input.isActive,
    );
    if (!attribute) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const staleCount = !input.isActive
      ? await this.taxonomyInvalidationService.invalidateAttribute(
          input.id,
          input.cityId,
        )
      : 0;

    return { success: true, attribute, staleCount };
  }
}
