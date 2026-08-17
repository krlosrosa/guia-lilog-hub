import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  CityTaxonomySynonymDuplicateError,
  type ScopedSynonymRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type CreateCityTaxonomySynonymInput = {
  actor: DiscoveryActor;
  cityId: string;
  kind: 'CATEGORY' | 'ATTRIBUTE';
  targetId: string;
  term: string;
};

export type CreateCityTaxonomySynonymOutput =
  | { success: true; synonym: ScopedSynonymRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON };

@Injectable()
export class CreateCityTaxonomySynonymUseCase extends AbstractUseCase<
  CreateCityTaxonomySynonymInput,
  CreateCityTaxonomySynonymOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: CreateCityTaxonomySynonymInput,
  ): Promise<CreateCityTaxonomySynonymOutput> {
    const denied = await assertCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const targetExists = await this.resolveTarget(
      input.kind,
      input.targetId,
      input.cityId,
    );
    if (!targetExists) {
      return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
    }

    try {
      const synonym = await this.cityTaxonomyRepository.createLocalSynonym(
        input.cityId,
        {
          kind: input.kind,
          targetId: input.targetId,
          term: input.term.trim(),
        },
      );

      const staleCount =
        await this.taxonomyInvalidationService.invalidateSynonymTarget(
          input.kind,
          input.targetId,
          input.cityId,
        );

      return { success: true, synonym, staleCount };
    } catch (error) {
      if (error instanceof CityTaxonomySynonymDuplicateError) {
        return {
          success: false,
          reason: DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
        };
      }

      throw error;
    }
  }

  private async resolveTarget(
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
    cityId: string,
  ): Promise<boolean> {
    if (kind === 'CATEGORY') {
      const category = await this.cityTaxonomyRepository.findScopedCategory(
        targetId,
        cityId,
      );
      return category !== null;
    }

    const attribute = await this.cityTaxonomyRepository.findScopedAttribute(
      targetId,
      cityId,
    );
    return attribute !== null;
  }
}
