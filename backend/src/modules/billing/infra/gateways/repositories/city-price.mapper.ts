import type { cityPrices } from '~/core/database/schema/city-prices.schema';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import { Money } from '~/modules/billing/domain/money.vo';

type CityPriceRow = typeof cityPrices.$inferSelect;

export function cityPriceToEntity(row: CityPriceRow): CityPrice {
  return new CityPrice({
    id: row.id,
    cityId: row.cityId,
    monthlyPriceCents: Money.fromDecimalBrl(Number(row.monthlyPrice)).toCents(),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  });
}

export function cityPriceToRow(cityPrice: CityPrice): {
  id: string;
  cityId: string;
  monthlyPrice: string;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: cityPrice.id,
    cityId: cityPrice.cityId,
    monthlyPrice: cityPrice.monthlyPrice.toString(),
    createdAt: cityPrice.createdAt,
    updatedAt: cityPrice.updatedAt,
  };
}
