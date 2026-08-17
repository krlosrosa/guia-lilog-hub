import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';

export interface PatchEstablishmentIdentityInput extends EstablishmentScopedInput {
  name?: string;
  slug?: string;
  description?: string | null;
}

export type PatchEstablishmentIdentityOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_SLUG_DUPLICATE_REASON };

@Injectable()
export class PatchEstablishmentIdentityUseCase extends AbstractUseCase<
  PatchEstablishmentIdentityInput,
  PatchEstablishmentIdentityOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly semanticIndexTriggerService: SemanticIndexTriggerService,
  ) {
    super();
  }

  async execute(
    input: PatchEstablishmentIdentityInput,
  ): Promise<PatchEstablishmentIdentityOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    if (input.slug !== undefined) {
      const duplicate = await this.establishmentRepository.existsSlugInCity(
        input.slug,
        input.cityId,
        input.establishmentId,
      );

      if (duplicate) {
        return {
          success: false,
          reason: ESTABLISHMENT_SLUG_DUPLICATE_REASON,
        };
      }
    }

    resolved.establishment.updateIdentity({
      name: input.name,
      slug: input.slug,
      description: input.description,
    });

    await this.establishmentRepository.save(resolved.establishment);
    await this.semanticIndexTriggerService.triggerIfSourceChanged(
      resolved.establishment.id,
    );

    return {
      success: true,
      establishment: resolved.establishment.toDto(),
    };
  }
}
