import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';

export interface ToggleEstablishmentStatusInput extends EstablishmentScopedInput {
  isActive: boolean;
}

export type ToggleEstablishmentStatusOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class ToggleEstablishmentStatusUseCase extends AbstractUseCase<
  ToggleEstablishmentStatusInput,
  ToggleEstablishmentStatusOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
  ) {
    super();
  }

  async execute(
    input: ToggleEstablishmentStatusInput,
  ): Promise<ToggleEstablishmentStatusOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    resolved.establishment.setActive(input.isActive);

    await this.establishmentRepository.save(resolved.establishment);

    return {
      success: true,
      establishment: resolved.establishment.toDto(),
    };
  }
}
