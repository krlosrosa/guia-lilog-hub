import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

const OVERVIEW_PAGE_LIMIT = 1000;

export type CityTaxonomyOverviewMetrics = {
  categories: {
    total: number;
    global: number;
    local: number;
    rootCount: number;
    subcategoryCount: number;
  };
  attributes: {
    total: number;
    global: number;
    local: number;
  };
  synonyms: {
    total: number;
    global: number;
    local: number;
  };
};

export type GetCityTaxonomyOverviewInput = {
  cityId: string;
  actor: DiscoveryActor;
};

export type GetCityTaxonomyOverviewOutput =
  | { success: true; overview: CityTaxonomyOverviewMetrics }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class GetCityTaxonomyOverviewUseCase extends AbstractUseCase<
  GetCityTaxonomyOverviewInput,
  GetCityTaxonomyOverviewOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: GetCityTaxonomyOverviewInput,
  ): Promise<GetCityTaxonomyOverviewOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const [categories, attributes, synonyms] = await Promise.all([
      this.cityTaxonomyRepository.listEffectiveCategories(input.cityId, {
        page: 1,
        limit: OVERVIEW_PAGE_LIMIT,
      }),
      this.cityTaxonomyRepository.listEffectiveAttributes(input.cityId, {
        page: 1,
        limit: OVERVIEW_PAGE_LIMIT,
      }),
      this.cityTaxonomyRepository.listCitySynonyms(input.cityId, {
        page: 1,
        limit: OVERVIEW_PAGE_LIMIT,
      }),
    ]);

    const activeCategories = categories.data.filter((row) => row.activeInCity);
    const globalCategories = activeCategories.filter(
      (row) => row.scope === 'GLOBAL',
    ).length;
    const localCategories = activeCategories.filter(
      (row) => row.scope === 'LOCAL',
    ).length;
    const rootCount = activeCategories.filter((row) => !row.parentId).length;
    const subcategoryCount = activeCategories.length - rootCount;

    const activeAttributes = attributes.data.filter((row) => row.activeInCity);

    const activeSynonyms = synonyms.data;

    return {
      success: true,
      overview: {
        categories: {
          total: activeCategories.length,
          global: globalCategories,
          local: localCategories,
          rootCount,
          subcategoryCount,
        },
        attributes: {
          total: activeAttributes.length,
          global: activeAttributes.filter((row) => row.scope === 'GLOBAL')
            .length,
          local: activeAttributes.filter((row) => row.scope === 'LOCAL')
            .length,
        },
        synonyms: {
          total: activeSynonyms.length,
          global: activeSynonyms.filter((row) => row.scope === 'GLOBAL')
            .length,
          local: activeSynonyms.filter((row) => row.scope === 'LOCAL').length,
        },
      },
    };
  }
}
