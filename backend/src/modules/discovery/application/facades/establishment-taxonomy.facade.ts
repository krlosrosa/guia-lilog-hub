import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentAttributes } from '~/core/database/schema/establishment-semantic.schema';
import type {
  EffectiveAttributeForCategoryRow,
  EffectiveCategoryTreeRow,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import {
  EstablishmentClassificationService,
  type ClassificationResolution,
  type ClassificationSelectionInput,
} from '~/modules/discovery/domain/establishment-classification.service';
import type { EstablishmentClassificationFailureReason } from '~/modules/establishments/domain/establishment-reason-codes';

export type TaxonomyOptionsDto = {
  categories: EffectiveCategoryTreeRow[];
  attributes: EffectiveAttributeForCategoryRow[];
};

export abstract class EstablishmentTaxonomyFacade {
  abstract listOptions(cityId: string): Promise<TaxonomyOptionsDto>;

  abstract resolveSelection(input: {
    cityId: string;
    categoryId: string;
    subcategoryId: string | null;
    attributeIds: string[];
  }): Promise<ClassificationResolution>;

  abstract saveOwnerAttributes(
    establishmentId: string,
    attributeIds: string[],
  ): Promise<void>;
}

export type { ClassificationResolution, EstablishmentClassificationFailureReason };

@Injectable()
export class EstablishmentTaxonomyFacadeImpl extends EstablishmentTaxonomyFacade {
  constructor(
    private readonly cityTaxonomyRepository: CityTaxonomyRepository,
    private readonly drizzleService: DrizzleService,
  ) {
    super();
  }

  async listOptions(cityId: string): Promise<TaxonomyOptionsDto> {
    const categories =
      await this.cityTaxonomyRepository.listEffectiveCategoryTree(cityId);
    const categoryIds = categories.map((category) => category.id);
    const attributes =
      await this.cityTaxonomyRepository.listEffectiveAttributesForCategories(
        cityId,
        categoryIds,
      );

    return { categories, attributes };
  }

  async resolveSelection(input: {
    cityId: string;
  } & ClassificationSelectionInput): Promise<ClassificationResolution> {
    const options = await this.listOptions(input.cityId);

    return EstablishmentClassificationService.resolve(
      options.categories,
      options.attributes,
      {
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId,
        attributeIds: input.attributeIds,
      },
    );
  }

  async saveOwnerAttributes(
    establishmentId: string,
    attributeIds: string[],
  ): Promise<void> {
    const uniqueAttributeIds = [...new Set(attributeIds)];

    await this.drizzleService.db.transaction(async (tx) => {
      await tx
        .delete(establishmentAttributes)
        .where(eq(establishmentAttributes.establishmentId, establishmentId));

      if (uniqueAttributeIds.length === 0) {
        return;
      }

      await tx.insert(establishmentAttributes).values(
        uniqueAttributeIds.map((attributeId) => ({
          establishmentId,
          attributeId,
          source: 'OWNER' as const,
        })),
      );
    });
  }
}
