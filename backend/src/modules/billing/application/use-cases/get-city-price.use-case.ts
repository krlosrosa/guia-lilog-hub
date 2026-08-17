import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import type { CityPriceDetailDto } from '~/modules/billing/domain/city-price-repository.port';

export interface GetCityPriceInput {
  cityId: string;
}

export type GetCityPriceOutput =
  | { success: true; cityPrice: CityPriceDetailDto }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class GetCityPriceUseCase extends AbstractUseCase<
  GetCityPriceInput,
  GetCityPriceOutput
> {
  constructor(private readonly cityPriceRepository: CityPriceRepository) {
    super();
  }

  async execute(input: GetCityPriceInput): Promise<GetCityPriceOutput> {
    const detail = await this.cityPriceRepository.getCityPriceDetail(
      input.cityId,
    );

    if (!detail) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    return { success: true, cityPrice: detail };
  }
}
