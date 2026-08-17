import { Injectable } from '@nestjs/common';

import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';

@Injectable()
export class TaxonomyInvalidationService {
  constructor(
    private readonly taxonomyAdminRepository: TaxonomyAdminRepository,
    private readonly curationRepository: CurationRepository,
  ) {}

  async invalidateCategorySubtree(categoryId: string): Promise<number>;
  async invalidateCategorySubtree(
    categoryId: string,
    cityId: string,
  ): Promise<number>;
  async invalidateCategorySubtree(
    categoryId: string,
    cityId?: string,
  ): Promise<number> {
    const descendants =
      await this.taxonomyAdminRepository.listDescendantCategoryIds(categoryId);
    const categoryIds = [categoryId, ...descendants];

    if (cityId !== undefined) {
      return this.curationRepository.markStaleByCategoryIds(
        categoryIds,
        cityId,
      );
    }

    return this.curationRepository.markStaleByCategoryIds(categoryIds);
  }

  async invalidateAttribute(attributeId: string): Promise<number>;
  async invalidateAttribute(attributeId: string, cityId: string): Promise<number>;
  async invalidateAttribute(
    attributeId: string,
    cityId?: string,
  ): Promise<number> {
    if (cityId !== undefined) {
      return this.curationRepository.markStaleByAttributeId(
        attributeId,
        cityId,
      );
    }

    return this.curationRepository.markStaleByAttributeId(attributeId);
  }

  async invalidateSynonymTarget(
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
  ): Promise<number>;
  async invalidateSynonymTarget(
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
    cityId: string,
  ): Promise<number>;
  async invalidateSynonymTarget(
    kind: 'CATEGORY' | 'ATTRIBUTE',
    targetId: string,
    cityId?: string,
  ): Promise<number> {
    if (kind === 'CATEGORY') {
      if (cityId !== undefined) {
        return this.invalidateCategorySubtree(targetId, cityId);
      }

      return this.invalidateCategorySubtree(targetId);
    }

    if (cityId !== undefined) {
      return this.invalidateAttribute(targetId, cityId);
    }

    return this.invalidateAttribute(targetId);
  }

  async invalidateEstablishments(establishmentIds: string[]): Promise<number> {
    if (establishmentIds.length === 0) {
      return 0;
    }

    return this.curationRepository.markStaleByEstablishmentIds(
      establishmentIds,
    );
  }
}
