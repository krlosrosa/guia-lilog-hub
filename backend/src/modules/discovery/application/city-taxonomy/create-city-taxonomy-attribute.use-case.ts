import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { DiscoveryActor } from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type ScopedAttributeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type CreateCityTaxonomyAttributeInput = {
  actor: DiscoveryActor;
  cityId: string;
  slug: string;
  name: string;
  isActive?: boolean;
};

export type CreateCityTaxonomyAttributeOutput =
  | { success: true; attribute: ScopedAttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };

@Injectable()
export class CreateCityTaxonomyAttributeUseCase extends AbstractUseCase<
  CreateCityTaxonomyAttributeInput,
  CreateCityTaxonomyAttributeOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: CreateCityTaxonomyAttributeInput,
  ): Promise<CreateCityTaxonomyAttributeOutput> {
    const denied = await assertCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const slug = normalizeTaxonomySlug(input.slug);
    const duplicate = await this.cityTaxonomyRepository.findLocalAttributeBySlug(
      input.cityId,
      slug,
    );
    if (duplicate) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
      };
    }

    const attribute = await this.cityTaxonomyRepository.createLocalAttribute(
      input.cityId,
      {
        slug,
        name: input.name.trim(),
        isActive: input.isActive ?? true,
      },
    );

    return { success: true, attribute, staleCount: 0 };
  }
}
