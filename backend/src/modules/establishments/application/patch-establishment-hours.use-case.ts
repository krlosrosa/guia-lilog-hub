import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import type { BusinessHours } from '~/modules/establishments/domain/business-hours.vo';
import {
  BUSINESS_HOURS_INVALID_REASON,
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';

export interface PatchEstablishmentHoursInput extends EstablishmentScopedInput {
  businessHours: BusinessHours | null;
}

export type PatchEstablishmentHoursOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof BUSINESS_HOURS_INVALID_REASON };

@Injectable()
export class PatchEstablishmentHoursUseCase extends AbstractUseCase<
  PatchEstablishmentHoursInput,
  PatchEstablishmentHoursOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
  ) {
    super();
  }

  async execute(
    input: PatchEstablishmentHoursInput,
  ): Promise<PatchEstablishmentHoursOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    try {
      resolved.establishment.updateBusinessHours(input.businessHours);
    } catch {
      return { success: false, reason: BUSINESS_HOURS_INVALID_REASON };
    }

    await this.establishmentRepository.save(resolved.establishment);

    return {
      success: true,
      establishment: resolved.establishment.toDto(),
    };
  }
}
