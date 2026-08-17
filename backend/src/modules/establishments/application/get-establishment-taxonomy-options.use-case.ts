import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  EstablishmentTaxonomyFacade,
  type TaxonomyOptionsDto,
} from '~/modules/discovery/application/facades/establishment-taxonomy.facade';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';

export type GetEstablishmentTaxonomyOptionsInput = EstablishmentScopedInput

export type GetEstablishmentTaxonomyOptionsOutput =
  | { success: true; options: TaxonomyOptionsDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class GetEstablishmentTaxonomyOptionsUseCase extends AbstractUseCase<
  GetEstablishmentTaxonomyOptionsInput,
  GetEstablishmentTaxonomyOptionsOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentTaxonomyFacade: EstablishmentTaxonomyFacade,
  ) {
    super();
  }

  async execute(
    input: GetEstablishmentTaxonomyOptionsInput,
  ): Promise<GetEstablishmentTaxonomyOptionsOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    const options = await this.establishmentTaxonomyFacade.listOptions(
      resolved.establishment.cityId,
    );

    return { success: true, options };
  }
}
