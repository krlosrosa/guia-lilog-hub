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
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type SetCityTaxonomyAttributeActivationInput = {
  actor: DiscoveryActor;
  cityId: string;
  id: string;
  isActive: boolean;
};

export type SetCityTaxonomyAttributeActivationOutput =
  | { success: true; attribute: ScopedAttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON };

@Injectable()
export class SetCityTaxonomyAttributeActivationUseCase extends AbstractUseCase<
  SetCityTaxonomyAttributeActivationInput,
  SetCityTaxonomyAttributeActivationOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: SetCityTaxonomyAttributeActivationInput,
  ): Promise<SetCityTaxonomyAttributeActivationOutput> {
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

    if (existing.scope !== 'GLOBAL') {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      };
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

    await this.cityTaxonomyRepository.setActivation(
      input.cityId,
      'ATTRIBUTE',
      input.id,
      input.isActive,
    );

    const attribute = await this.cityTaxonomyRepository.findScopedAttribute(
      input.id,
      input.cityId,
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
