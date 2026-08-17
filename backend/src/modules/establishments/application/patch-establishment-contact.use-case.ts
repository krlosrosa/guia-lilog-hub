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

export interface PatchEstablishmentContactInput extends EstablishmentScopedInput {
  phone?: string;
  whatsapp?: string | null;
  email?: string | null;
  instagramOrSite?: string | null;
}

export type PatchEstablishmentContactOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class PatchEstablishmentContactUseCase extends AbstractUseCase<
  PatchEstablishmentContactInput,
  PatchEstablishmentContactOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
  ) {
    super();
  }

  async execute(
    input: PatchEstablishmentContactInput,
  ): Promise<PatchEstablishmentContactOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    resolved.establishment.updateContact({
      phone: input.phone,
      whatsapp: input.whatsapp,
      email: input.email,
      instagramOrSite: input.instagramOrSite,
    });

    await this.establishmentRepository.save(resolved.establishment);

    return {
      success: true,
      establishment: resolved.establishment.toDto(),
    };
  }
}
