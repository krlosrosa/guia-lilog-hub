import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

export type InvoiceStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RECEIVED'
  | 'OVERDUE'
  | 'REFUNDED'
  | 'CANCELED';

export interface IInvoiceEntityProps extends BaseEntityProps {
  asaasPaymentId: string;
  subscriptionId?: string | null;
  servicePurchaseId?: string | null;
  establishmentId: string;
  cityId: string;
  amountCents: number;
  billingType: BillingType;
  status: InvoiceStatus;
  dueDate: Date;
  paidAt?: Date | null;
  invoiceUrl?: string | null;
}

export class Invoice extends BaseEntity<IInvoiceEntityProps> {
  private readonly _asaasPaymentId: string;
  private readonly _subscriptionId: string | null;
  private readonly _servicePurchaseId: string | null;
  private readonly _establishmentId: string;
  private readonly _cityId: string;
  private readonly _amount: Money;
  private readonly _billingType: BillingType;
  private _status: InvoiceStatus;
  private readonly _dueDate: Date;
  private _paidAt: Date | null;
  private _invoiceUrl: string | null;

  constructor(props: IInvoiceEntityProps) {
    super(props);
    this._asaasPaymentId = props.asaasPaymentId;
    this._subscriptionId = props.subscriptionId ?? null;
    this._servicePurchaseId = props.servicePurchaseId ?? null;
    this._establishmentId = props.establishmentId;
    this._cityId = props.cityId;
    this._amount = Money.fromCents(props.amountCents);
    this._billingType = props.billingType;
    this._status = props.status;
    this._dueDate = props.dueDate;
    this._paidAt = props.paidAt ?? null;
    this._invoiceUrl = props.invoiceUrl ?? null;
  }

  get asaasPaymentId(): string {
    return this._asaasPaymentId;
  }

  get subscriptionId(): string | null {
    return this._subscriptionId;
  }

  get servicePurchaseId(): string | null {
    return this._servicePurchaseId;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get cityId(): string {
    return this._cityId;
  }

  get amount(): Money {
    return this._amount;
  }

  get billingType(): BillingType {
    return this._billingType;
  }

  get status(): InvoiceStatus {
    return this._status;
  }

  get dueDate(): Date {
    return this._dueDate;
  }

  get paidAt(): Date | null {
    return this._paidAt;
  }

  get invoiceUrl(): string | null {
    return this._invoiceUrl;
  }

  static mirrorFromPayment(input: {
    asaasPaymentId: string;
    subscriptionId?: string | null;
    servicePurchaseId?: string | null;
    establishmentId: string;
    cityId: string;
    amountCents: number;
    billingType: BillingType;
    dueDate: Date;
    invoiceUrl?: string | null;
  }): Invoice {
    return new Invoice({
      asaasPaymentId: input.asaasPaymentId,
      subscriptionId: input.subscriptionId ?? null,
      servicePurchaseId: input.servicePurchaseId ?? null,
      establishmentId: input.establishmentId,
      cityId: input.cityId,
      amountCents: input.amountCents,
      billingType: input.billingType,
      status: 'PENDING',
      dueDate: input.dueDate,
      invoiceUrl: input.invoiceUrl ?? null,
    });
  }

  updateStatus(
    status: InvoiceStatus,
    input?: { paidAt?: Date | null; invoiceUrl?: string | null },
  ): void {
    if (this._status === status && !input?.paidAt && !input?.invoiceUrl) {
      return;
    }

    this._status = status;

    if (input?.paidAt !== undefined) {
      this._paidAt = input.paidAt;
    }

    if (input?.invoiceUrl !== undefined && input.invoiceUrl) {
      this._invoiceUrl = input.invoiceUrl;
    }

    this._updatedAt = new Date();
  }
}
