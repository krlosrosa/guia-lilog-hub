import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { normalizeTaxonomySlug } from '~/modules/discovery/application/normalize-taxonomy-slug';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import {
  CityTaxonomyRepository,
  type ScopedCategoryRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyScopeService } from '~/modules/discovery/domain/city-taxonomy-scope.service';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_CYCLE_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_NOT_FOUND_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyHierarchyService } from '~/modules/discovery/domain/taxonomy-hierarchy.service';

export type UpdateCityTaxonomyCategoryInput = {
  cityId: string;
  actor: DiscoveryActor;
  id: string;
  parentId?: string | null;
  slug: string;
  name: string;
  legacyEnum?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

export type UpdateCityTaxonomyCategoryOutput =
  | { success: true; category: ScopedCategoryRow; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_NOT_FOUND_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_CYCLE_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON }
  | { success: false; reason: typeof DISCOVERY_TAXONOMY_CROSS_CITY_REASON };

@Injectable()
export class UpdateCityTaxonomyCategoryUseCase extends AbstractUseCase<
  UpdateCityTaxonomyCategoryInput,
  UpdateCityTaxonomyCategoryOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly cityTaxonomyScopeService: CityTaxonomyScopeService,
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly taxonomyHierarchyService: TaxonomyHierarchyService,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: UpdateCityTaxonomyCategoryInput,
  ): Promise<UpdateCityTaxonomyCategoryOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );
    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const existing = await this.cityTaxonomyRepository.findScopedCategory(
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
      return { success: false, reason: editable.reason };
    }

    const slug = normalizeTaxonomySlug(input.slug);
    const parentId = input.parentId ?? null;
    const sortOrder = input.sortOrder ?? existing.sortOrder;
    const isActive = input.isActive ?? existing.isActive;

    const duplicateSlug =
      await this.cityTaxonomyRepository.findLocalCategoryBySlug(
        input.cityId,
        slug,
        existing.id,
      );
    if (duplicateSlug) {
      return { success: false, reason: DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON };
    }

    if (parentId) {
      const parent = await this.cityTaxonomyRepository.findScopedCategory(
        parentId,
        input.cityId,
      );
      if (!parent) {
        return { success: false, reason: DISCOVERY_TAXONOMY_NOT_FOUND_REASON };
      }

      const parentScope = this.cityTaxonomyScopeService.assertParentScope(
        parent,
        input.cityId,
      );
      if (!parentScope.success) {
        return { success: false, reason: parentScope.reason };
      }

      const descendants =
        await this.taxonomyAdminRepository.listDescendantCategoryIds(
          existing.id,
        );
      if (
        this.taxonomyHierarchyService.wouldCreateCycle(
          existing.id,
          parentId,
          descendants,
        )
      ) {
        return { success: false, reason: DISCOVERY_TAXONOMY_CYCLE_REASON };
      }
    }

    const category = await this.cityTaxonomyRepository.updateLocalCategory(
      existing.id,
      input.cityId,
      {
        parentId,
        slug,
        name: input.name.trim(),
        legacyEnum: input.legacyEnum ?? null,
        sortOrder,
        isActive,
      },
    );

    const semanticFieldsChanged =
      existing.name !== category.name ||
      existing.slug !== category.slug ||
      existing.parentId !== category.parentId;

    const staleCount = semanticFieldsChanged
      ? await this.taxonomyInvalidationService.invalidateCategorySubtree(
          existing.id,
          input.cityId,
        )
      : 0;

    return { success: true, category, staleCount };
  }
}
