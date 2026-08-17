import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';

export type CommissionStatus = 'PENDING' | 'SETTLED' | 'REVERSED';

export interface ICommissionEntityProps extends BaseEntityProps {
  invoiceId: string;
  franchiseeId: string;
  establishmentId: string;
  cityId: string;
  rate: number;
  baseAmountCents: number;
  amountCents: number;
  status: CommissionStatus;
}

export interface CommissionEffectiveValues {
  invoiceId: string;
  franchiseeId: string;
  establishmentId: string;
  cityId: string;
  rate: number;
  baseAmount: number;
  amount: number;
}

export class Commission extends BaseEntity<ICommissionEntityProps> {
  private readonly _invoiceId: string;
  private readonly _franchiseeId: string;
  private readonly _establishmentId: string;
  private readonly _cityId: string;
  private readonly _rate: number;
  private readonly _baseAmount: Money;
  private readonly _amount: Money;
  private _status: CommissionStatus;

  constructor(props: ICommissionEntityProps) {
    super(props);
    this._invoiceId = props.invoiceId;
    this._franchiseeId = props.franchiseeId;
    this._establishmentId = props.establishmentId;
    this._cityId = props.cityId;
    this._rate = props.rate;
    this._baseAmount = Money.fromCents(props.baseAmountCents);
    this._amount = Money.fromCents(props.amountCents);
    this._status = props.status;
  }

  get invoiceId(): string {
    return this._invoiceId;
  }

  get franchiseeId(): string {
    return this._franchiseeId;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get cityId(): string {
    return this._cityId;
  }

  get rate(): number {
    return this._rate;
  }

  get baseAmount(): Money {
    return this._baseAmount;
  }

  get amount(): Money {
    return this._amount;
  }

  get status(): CommissionStatus {
    return this._status;
  }

  static createPending(values: CommissionEffectiveValues): Commission {
    return Commission.createWithStatus(values, 'PENDING');
  }

  static createSettled(values: CommissionEffectiveValues): Commission {
    return Commission.createWithStatus(values, 'SETTLED');
  }

  markSettled(): void {
    if (this._status === 'SETTLED') {
      return;
    }

    this._status = 'SETTLED';
    this._updatedAt = new Date();
  }

  markReversed(): void {
    if (this._status === 'REVERSED') {
      return;
    }

    this._status = 'REVERSED';
    this._updatedAt = new Date();
  }

  private static createWithStatus(
    values: CommissionEffectiveValues,
    status: CommissionStatus,
  ): Commission {
    return new Commission({
      invoiceId: values.invoiceId,
      franchiseeId: values.franchiseeId,
      establishmentId: values.establishmentId,
      cityId: values.cityId,
      rate: values.rate,
      baseAmountCents: Money.fromDecimalBrl(values.baseAmount).toCents(),
      amountCents: Money.fromDecimalBrl(values.amount).toCents(),
      status,
    });
  }
}
