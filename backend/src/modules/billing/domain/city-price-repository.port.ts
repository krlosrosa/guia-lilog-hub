import type { PaginatedResult } from '~/common/pagination/pagination';
import type { CityPrice } from '~/modules/billing/domain/city-price.entity';

export type CityPricingStatus = 'PRICED' | 'AWAITING_PRICING';

export interface CityPriceDetailDto {
  cityId: string;
  cityName: string;
  stateCode: string;
  slug: string;
  monthlyPrice: number | null;
  pricingStatus: CityPricingStatus;
  updatedAt: string | null;
}

export interface CityPricingListItemDto {
  cityId: string;
  cityName: string;
  stateCode: string;
  slug: string;
  cityIsActive: boolean;
  monthlyPrice: number | null;
  pricingStatus: CityPricingStatus;
  updatedAt: string | null;
}

export interface ListCityPricingQuery {
  page: number;
  limit: number;
  search?: string;
  stateCode?: string;
}

export abstract class CityPriceRepository {
  abstract findByCityId(cityId: string): Promise<CityPrice | null>;

  abstract findByCityIds(cityIds: string[]): Promise<Map<string, CityPrice>>;

  abstract save(cityPrice: CityPrice): Promise<void>;

  abstract cityExists(cityId: string): Promise<boolean>;

  abstract getCityPriceDetail(
    cityId: string,
  ): Promise<CityPriceDetailDto | null>;

  abstract listCityPricing(
    query: ListCityPricingQuery,
  ): Promise<PaginatedResult<CityPricingListItemDto>>;
}
