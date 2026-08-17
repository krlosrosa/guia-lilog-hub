import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import {
  CityPriceRepository,
  type CityPricingListItemDto,
} from '~/modules/billing/domain/city-price-repository.port';

export interface ListCityPricesInput {
  page?: number;
  limit?: number;
  search?: string;
  stateCode?: string;
}

@Injectable()
export class ListCityPricesUseCase extends AbstractUseCase<
  ListCityPricesInput,
  PaginatedResult<CityPricingListItemDto>
> {
  constructor(private readonly cityPriceRepository: CityPriceRepository) {
    super();
  }

  async execute(
    input: ListCityPricesInput,
  ): Promise<PaginatedResult<CityPricingListItemDto>> {
    const { page, limit } = normalizePagination(input.page, input.limit);

    return this.cityPriceRepository.listCityPricing({
      page,
      limit,
      search: input.search,
      stateCode: input.stateCode,
    });
  }
}
