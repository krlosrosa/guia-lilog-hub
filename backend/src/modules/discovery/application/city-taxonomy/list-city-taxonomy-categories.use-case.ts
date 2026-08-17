import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import type {
  Paginated,
  ScopedCategoryRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import type { ListCategoriesQuery } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

export type ListCityTaxonomyCategoriesInput = ListCategoriesQuery & {
  cityId: string;
  actor: DiscoveryActor;
};

export type ListCityTaxonomyCategoriesOutput =
  | { success: true; result: Paginated<ScopedCategoryRow> }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListCityTaxonomyCategoriesUseCase extends AbstractUseCase<
  ListCityTaxonomyCategoriesInput,
  ListCityTaxonomyCategoriesOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: ListCityTaxonomyCategoriesInput,
  ): Promise<ListCityTaxonomyCategoriesOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const result = await this.cityTaxonomyRepository.listEffectiveCategories(
      input.cityId,
      {
        page: input.page,
        limit: input.limit,
        search: input.search,
        isActive: input.isActive,
        level: input.level,
      },
    );

    return { success: true, result };
  }
}
