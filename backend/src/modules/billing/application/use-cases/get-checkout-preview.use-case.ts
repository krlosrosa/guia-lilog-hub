import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_PRICE_NOT_CONFIGURED_REASON } from '~/modules/billing/domain/billing-reason-codes';
import {
  buildCheckoutQuote,
  type CheckoutQuoteDto,
} from '~/modules/billing/domain/checkout-quote.types';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

export type GetCheckoutPreviewInput = EstablishmentScopedInput;

export type GetCheckoutPreviewOutput =
  | { success: true; quote: CheckoutQuoteDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof CITY_PRICE_NOT_CONFIGURED_REASON };

@Injectable()
export class GetCheckoutPreviewUseCase extends AbstractUseCase<
  GetCheckoutPreviewInput,
  GetCheckoutPreviewOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly cityPriceRepository: CityPriceRepository,
    private readonly franchiseesFacade: FranchiseesFacade,
  ) {
    super();
  }

  async execute(
    input: GetCheckoutPreviewInput,
  ): Promise<GetCheckoutPreviewOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const establishment = resolved.establishment;
    const cityPrice = await this.cityPriceRepository.getCityPriceDetail(
      establishment.cityId,
    );

    if (!cityPrice || cityPrice.monthlyPrice === null) {
      return { success: false, reason: CITY_PRICE_NOT_CONFIGURED_REASON };
    }

    const franchisee = await this.franchiseesFacade.findActiveByCity(
      establishment.cityId,
    );

    return {
      success: true,
      quote: buildCheckoutQuote({
        monthlyPrice: cityPrice.monthlyPrice,
        cityName: cityPrice.cityName,
        stateCode: cityPrice.stateCode,
        franchisee,
      }),
    };
  }
}
