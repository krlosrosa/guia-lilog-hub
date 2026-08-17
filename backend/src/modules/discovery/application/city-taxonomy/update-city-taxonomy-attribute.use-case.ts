import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCityAccess } from '~/modules/discovery/application/city-taxonomy/assert-city-access';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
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
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type UpdateCityTaxonomyAttributeInput = {
  actor: DiscoveryActor;
  cityId: string;
  id: string;
  slug: string;
  name: string;
  isActive?: boolean;
};

export type UpdateCityTaxonomyAttributeOutput =
  | { success: true; attribute: ScopedAttributeRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };

@Injectable()
export class UpdateCityTaxonomyAttributeUseCase extends AbstractUseCase<
  UpdateCityTaxonomyAttributeInput,
  UpdateCityTaxonomyAttributeOutput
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
    input: UpdateCityTaxonomyAttributeInput,
  ): Promise<UpdateCityTaxonomyAttributeOutput> {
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

    const slug = normalizeTaxonomySlug(input.slug);
    const duplicate = await this.cityTaxonomyRepository.findLocalAttributeBySlug(
      input.cityId,
      slug,
      input.id,
    );
    if (duplicate) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
      };
    }

    const attribute = await this.cityTaxonomyRepository.updateLocalAttribute(
      input.id,
      input.cityId,
      {
        slug,
        name: input.name.trim(),
        isActive: input.isActive ?? existing.isActive,
      },
    );

    const semanticFieldsChanged =
      existing.name !== attribute.name || existing.slug !== attribute.slug;

    const staleCount = semanticFieldsChanged
      ? await this.taxonomyInvalidationService.invalidateAttribute(
          input.id,
          input.cityId,
        )
      : 0;

    return { success: true, attribute, staleCount };
  }
}
