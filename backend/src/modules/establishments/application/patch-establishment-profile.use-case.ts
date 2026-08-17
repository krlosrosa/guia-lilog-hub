import { Injectable } from '@nestjs/common';
import { ZodError } from 'zod';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  EstablishmentTaxonomyFacade,
} from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import { EstablishmentClassificationService } from '~/modules/discovery/domain/establishment-classification.service';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_INVALID_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';

export interface PatchEstablishmentProfileInput extends EstablishmentScopedInput {
  categoryId?: string;
  subcategoryId?: string | null;
  attributeIds?: string[];
  address?: {
    cep: string;
    street: string;
    number: string;
    complement?: string | null;
    neighborhood: string;
    lat?: number | null;
    lng?: number | null;
    city?: string | null;
    state?: string | null;
    locationCleared?: boolean;
  };
}

export type PatchEstablishmentProfileOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_CATEGORY_INVALID_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON };

@Injectable()
export class PatchEstablishmentProfileUseCase extends AbstractUseCase<
  PatchEstablishmentProfileInput,
  PatchEstablishmentProfileOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentTaxonomyFacade: EstablishmentTaxonomyFacade,
    private readonly semanticIndexTriggerService: SemanticIndexTriggerService,
  ) {
    super();
  }

  async execute(
    input: PatchEstablishmentProfileInput,
  ): Promise<PatchEstablishmentProfileOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    try {
      resolved.establishment.updateProfile({
        address: input.address,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return {
          success: false,
          reason: ESTABLISHMENT_CATEGORY_INVALID_REASON,
        };
      }

      throw error;
    }

    await this.establishmentRepository.save(resolved.establishment);

    if (input.categoryId !== undefined) {
      const options = await this.establishmentTaxonomyFacade.listOptions(
        resolved.establishment.cityId,
      );
      const resolution = EstablishmentClassificationService.resolve(
        options.categories,
        options.attributes,
        {
          categoryId: input.categoryId,
          subcategoryId: input.subcategoryId ?? null,
          attributeIds: input.attributeIds ?? [],
        },
      );

      if (!resolution.valid) {
        return { success: false, reason: resolution.reason };
      }

      const rootCategory = options.categories.find(
        (category) => category.id === input.categoryId,
      );
      const subcategory = input.subcategoryId
        ? options.categories.find((category) => category.id === input.subcategoryId)
        : null;

      await this.establishmentRepository.updateClassification(
        resolved.establishment.id,
        resolution.leafCategoryId,
        'OWNER',
      );
      await this.establishmentTaxonomyFacade.saveOwnerAttributes(
        resolved.establishment.id,
        resolution.attributeIds,
      );

      resolved.establishment.applyClassification({
        leafCategoryId: resolution.leafCategoryId,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId ?? null,
        categoryName: rootCategory?.name ?? null,
        subcategoryName: subcategory?.name ?? null,
        categorySource: 'OWNER',
      });

      await this.establishmentRepository.save(resolved.establishment);
    } else if (input.attributeIds !== undefined) {
      await this.establishmentTaxonomyFacade.saveOwnerAttributes(
        resolved.establishment.id,
        input.attributeIds,
      );
    }

    await this.semanticIndexTriggerService.triggerIfSourceChanged(
      resolved.establishment.id,
    );

    const refreshed = await this.establishmentRepository.findByIdForOwner(
      resolved.establishment.id,
      input.ownerId,
      input.cityId,
    );

    return {
      success: true,
      establishment: (refreshed ?? resolved.establishment).toDto(),
    };
  }
}
