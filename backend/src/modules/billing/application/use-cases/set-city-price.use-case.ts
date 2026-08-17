import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import type { CityPriceDetailDto } from '~/modules/billing/domain/city-price-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';

export interface SetCityPriceInput {
  cityId: string;
  monthlyPrice: number;
}

export type SetCityPriceOutput =
  | { success: true; cityPrice: CityPriceDetailDto }
  | { success: false; reason: typeof CITY_NOT_FOUND_REASON };

@Injectable()
export class SetCityPriceUseCase extends AbstractUseCase<
  SetCityPriceInput,
  SetCityPriceOutput
> {
  constructor(private readonly cityPriceRepository: CityPriceRepository) {
    super();
  }

  async execute(input: SetCityPriceInput): Promise<SetCityPriceOutput> {
    const cityExists = await this.cityPriceRepository.cityExists(input.cityId);

    if (!cityExists) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const existing = await this.cityPriceRepository.findByCityId(input.cityId);

    if (existing) {
      existing.updateMonthlyPrice(input.monthlyPrice);
      await this.cityPriceRepository.save(existing);
    } else {
      const created = CityPrice.createNew({
        cityId: input.cityId,
        monthlyPrice: input.monthlyPrice,
      });
      await this.cityPriceRepository.save(created);
    }

    const detail = await this.cityPriceRepository.getCityPriceDetail(
      input.cityId,
    );

    if (!detail) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    return { success: true, cityPrice: detail };
  }
}
