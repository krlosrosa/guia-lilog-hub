import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import type { TaxonomyScope } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import type { CurationDetail } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_CURATION_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

const TAXONOMY_OPTIONS_LIMIT = 500;

export type CityCurationCategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  scope: TaxonomyScope;
};

export type CityCurationAttributeOption = {
  id: string;
  name: string;
  scope: TaxonomyScope;
};

export type GetCityCurationEstablishmentInput = {
  cityId: string;
  establishmentId: string;
  actor: DiscoveryActor;
};

export type GetCityCurationEstablishmentOutput =
  | {
      success: true;
      detail: CurationDetail;
      categoryOptions: CityCurationCategoryOption[];
      attributeOptions: CityCurationAttributeOption[];
    }
  | {
      success: false;
      reason:
        | typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON
        | typeof DISCOVERY_CURATION_NOT_FOUND_REASON;
    };

@Injectable()
export class GetCityCurationEstablishmentUseCase extends AbstractUseCase<
  GetCityCurationEstablishmentInput,
  GetCityCurationEstablishmentOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly curationRepository: CurationRepository,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
  ) {
    super();
  }

  async execute(
    input: GetCityCurationEstablishmentInput,
  ): Promise<GetCityCurationEstablishmentOutput> {
    const canAccessRequestedCity = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );

    if (!canAccessRequestedCity) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const detail = await this.curationRepository.findCurationDetail(
      input.establishmentId,
    );

    if (!detail) {
      return { success: false, reason: DISCOVERY_CURATION_NOT_FOUND_REASON };
    }

    const canAccessEstablishmentCity = await this.cityScopePort.canAccessCity(
      input.actor,
      detail.cityId,
    );

    if (!canAccessEstablishmentCity || detail.cityId !== input.cityId) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const [categories, attributes] = await Promise.all([
      this.cityTaxonomyRepository.listEffectiveCategories(input.cityId, {
        page: 1,
        limit: TAXONOMY_OPTIONS_LIMIT,
        isActive: true,
        level: 'child',
      }),
      this.cityTaxonomyRepository.listEffectiveAttributes(input.cityId, {
        page: 1,
        limit: TAXONOMY_OPTIONS_LIMIT,
        isActive: true,
      }),
    ]);

    return {
      success: true,
      detail,
      categoryOptions: categories.data.map((row) => ({
        id: row.id,
        name: row.name,
        parentId: row.parentId,
        scope: row.scope,
      })),
      attributeOptions: attributes.data.map((row) => ({
        id: row.id,
        name: row.name,
        scope: row.scope,
      })),
    };
  }
}
