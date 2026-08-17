import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

export type ServicePurchaseStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELED';

export interface IServicePurchaseEntityProps extends BaseEntityProps {
  establishmentId: string;
  catalogItemId: string;
  priceCents: number;
  billingType: BillingType;
  status: ServicePurchaseStatus;
  asaasPaymentId: string;
}

export interface IServicePurchaseDto {
  id: string;
  establishmentId: string;
  catalogItemId: string;
  price: number;
  billingType: BillingType;
  status: ServicePurchaseStatus;
  asaasPaymentId: string;
  createdAt: string;
  updatedAt: string;
}

export class ServicePurchase extends BaseEntity<IServicePurchaseEntityProps> {
  private readonly _establishmentId: string;
  private readonly _catalogItemId: string;
  private readonly _price: Money;
  private readonly _billingType: BillingType;
  private _status: ServicePurchaseStatus;
  private readonly _asaasPaymentId: string;

  constructor(props: IServicePurchaseEntityProps) {
    super(props);
    this._establishmentId = props.establishmentId;
    this._catalogItemId = props.catalogItemId;
    this._price = Money.fromCents(props.priceCents);
    this._billingType = props.billingType;
    this._status = props.status;
    this._asaasPaymentId = props.asaasPaymentId;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get catalogItemId(): string {
    return this._catalogItemId;
  }

  get price(): Money {
    return this._price;
  }

  get billingType(): BillingType {
    return this._billingType;
  }

  get status(): ServicePurchaseStatus {
    return this._status;
  }

  get asaasPaymentId(): string {
    return this._asaasPaymentId;
  }

  static createPending(input: {
    establishmentId: string;
    catalogItemId: string;
    priceCents: number;
    billingType: BillingType;
    asaasPaymentId: string;
  }): ServicePurchase {
    return new ServicePurchase({
      establishmentId: input.establishmentId,
      catalogItemId: input.catalogItemId,
      priceCents: input.priceCents,
      billingType: input.billingType,
      status: 'PENDING_PAYMENT',
      asaasPaymentId: input.asaasPaymentId,
    });
  }

  markPaid(): void {
    if (this._status === 'PAID') {
      return;
    }

    this._status = 'PAID';
    this._updatedAt = new Date();
  }

  toDto(): IServicePurchaseDto {
    return {
      id: this.id,
      establishmentId: this._establishmentId,
      catalogItemId: this._catalogItemId,
      price: this._price.toDecimalBrl(),
      billingType: this._billingType,
      status: this._status,
      asaasPaymentId: this._asaasPaymentId,
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
