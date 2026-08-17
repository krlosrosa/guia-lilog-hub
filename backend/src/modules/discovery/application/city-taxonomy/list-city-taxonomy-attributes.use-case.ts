import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type Paginated,
  type ScopedAttributeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import type { ListAttributesQuery } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListCityTaxonomyAttributesInput = ListAttributesQuery & {
  cityId: string;
  actor: DiscoveryActor;
};

export type ListCityTaxonomyAttributesOutput =
  | { success: true; result: Paginated<ScopedAttributeRow> }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListCityTaxonomyAttributesUseCase extends AbstractUseCase<
  ListCityTaxonomyAttributesInput,
  ListCityTaxonomyAttributesOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: ListCityTaxonomyAttributesInput,
  ): Promise<ListCityTaxonomyAttributesOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const result = await this.cityTaxonomyRepository.listEffectiveAttributes(
      input.cityId,
      {
        page: input.page,
        limit: input.limit,
        search: input.search,
        isActive: input.isActive,
      },
    );

    return { success: true, result };
  }
}
