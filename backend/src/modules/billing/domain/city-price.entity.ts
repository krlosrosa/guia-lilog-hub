import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';

export interface ICityPriceEntityProps extends BaseEntityProps {
  cityId: string;
  monthlyPriceCents: number;
}

export interface ICityPriceDto {
  cityId: string;
  monthlyPrice: number;
  pricingStatus: 'PRICED';
  updatedAt: string;
}

/**
 * City-level monthly subscription price (RF01).
 * Price updates apply only to new contracts — existing subscriptions keep
 * their contracted_price snapshot (RF04 grandfathering).
 */
export class CityPrice extends BaseEntity<ICityPriceEntityProps> {
  private readonly _cityId: string;
  private _monthlyPrice: Money;

  constructor(props: ICityPriceEntityProps) {
    super(props);
    this._cityId = props.cityId;
    this._monthlyPrice = Money.fromCents(props.monthlyPriceCents);
  }

  get cityId(): string {
    return this._cityId;
  }

  get monthlyPrice(): Money {
    return this._monthlyPrice;
  }

  static createNew(input: { cityId: string; monthlyPrice: number }): CityPrice {
    return new CityPrice({
      cityId: input.cityId,
      monthlyPriceCents: Money.fromDecimalBrl(input.monthlyPrice).toCents(),
    });
  }

  /**
   * Updates the catalog price for future contracts only (RF04).
   */
  updateMonthlyPrice(monthlyPrice: number): void {
    this._monthlyPrice = Money.fromDecimalBrl(monthlyPrice);
    this._updatedAt = new Date();
  }

  toDto(): ICityPriceDto {
    return {
      cityId: this._cityId,
      monthlyPrice: this._monthlyPrice.toDecimalBrl(),
      pricingStatus: 'PRICED',
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
