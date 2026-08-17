import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type Paginated,
  type ScopedSynonymRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import type { ListSynonymsQuery } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListCityTaxonomySynonymsInput = ListSynonymsQuery & {
  cityId: string;
  actor: DiscoveryActor;
};

export type ListCityTaxonomySynonymsOutput =
  | { success: true; result: Paginated<ScopedSynonymRow> }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListCityTaxonomySynonymsUseCase extends AbstractUseCase<
  ListCityTaxonomySynonymsInput,
  ListCityTaxonomySynonymsOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: ListCityTaxonomySynonymsInput,
  ): Promise<ListCityTaxonomySynonymsOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const result = await this.cityTaxonomyRepository.listCitySynonyms(
      input.cityId,
      {
        page: input.page,
        limit: input.limit,
        search: input.search,
        kind: input.kind,
      },
    );

    return { success: true, result };
  }
}
