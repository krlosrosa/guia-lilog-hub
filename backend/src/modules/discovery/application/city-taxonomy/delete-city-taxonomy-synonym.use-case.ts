import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type DeleteCityTaxonomySynonymInput = {
  actor: DiscoveryActor;
  cityId: string;
  id: string;
};

export type DeleteCityTaxonomySynonymOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON };

@Injectable()
export class DeleteCityTaxonomySynonymUseCase extends AbstractUseCase<
  DeleteCityTaxonomySynonymInput,
  DeleteCityTaxonomySynonymOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: DeleteCityTaxonomySynonymInput,
  ): Promise<DeleteCityTaxonomySynonymOutput> {
    const denied = await assertCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const listed = await this.cityTaxonomyRepository.listCitySynonyms(
      input.cityId,
      { page: 1, limit: 1000 },
    );
    const existing = listed.data.find(
      (item) => item.id === input.id && item.scope === 'LOCAL',
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const deleted = await this.cityTaxonomyRepository.deleteLocalSynonym(
      input.id,
      input.cityId,
    );
    if (!deleted) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    const staleCount =
      await this.taxonomyInvalidationService.invalidateSynonymTarget(
        existing.kind,
        existing.targetId,
        input.cityId,
      );

    return { success: true, staleCount };
  }
}
