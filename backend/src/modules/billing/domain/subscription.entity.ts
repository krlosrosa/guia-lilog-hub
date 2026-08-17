import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import { Money } from '~/modules/billing/domain/money.vo';

export type SubscriptionKind = 'BASE' | 'MODULE';

/** Persisted subscription lifecycle — trial is derived without a row (techspec). */
export type SubscriptionStoredStatus =
  | 'ACTIVE'
  | 'GRACE'
  | 'SUSPENDED'
  | 'CANCELED';

export type BillingType = 'CREDIT_CARD' | 'PIX';

export interface ISubscriptionEntityProps extends BaseEntityProps {
  establishmentId: string;
  kind: SubscriptionKind;
  catalogItemId?: string | null;
  status: SubscriptionStoredStatus;
  billingType: BillingType;
  contractedPriceCents: number;
  nextDueDate?: Date | null;
  graceEndsAt?: Date | null;
  paidUntil?: Date | null;
  asaasSubscriptionId: string;
  cardBrand?: string | null;
  cardLast4?: string | null;
  canceledAt?: Date | null;
  cancellationReason?: string | null;
  cancellationNotes?: string | null;
}

export interface ISubscriptionDto {
  id: string;
  establishmentId: string;
  kind: SubscriptionKind;
  catalogItemId: string | null;
  status: SubscriptionStoredStatus;
  billingType: BillingType;
  contractedPrice: number;
  nextDueDate: string | null;
  graceEndsAt: string | null;
  paidUntil: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export class Subscription extends BaseEntity<ISubscriptionEntityProps> {
  private readonly _establishmentId: string;
  private readonly _kind: SubscriptionKind;
  private readonly _catalogItemId: string | null;
  private _status: SubscriptionStoredStatus;
  private _billingType: BillingType;
  private _contractedPrice: Money;
  private _nextDueDate: Date | null;
  private _graceEndsAt: Date | null;
  private _paidUntil: Date | null;
  private readonly _asaasSubscriptionId: string;
  private _cardBrand: string | null;
  private _cardLast4: string | null;
  private _canceledAt: Date | null;
  private _cancellationReason: string | null;
  private _cancellationNotes: string | null;

  constructor(props: ISubscriptionEntityProps) {
    super(props);
    this._establishmentId = props.establishmentId;
    this._kind = props.kind;
    this._catalogItemId = props.catalogItemId ?? null;
    this._status = props.status;
    this._billingType = props.billingType;
    this._contractedPrice = Money.fromCents(props.contractedPriceCents);
    this._nextDueDate = props.nextDueDate ?? null;
    this._graceEndsAt = props.graceEndsAt ?? null;
    this._paidUntil = props.paidUntil ?? null;
    this._asaasSubscriptionId = props.asaasSubscriptionId;
    this._cardBrand = props.cardBrand ?? null;
    this._cardLast4 = props.cardLast4 ?? null;
    this._canceledAt = props.canceledAt ?? null;
    this._cancellationReason = props.cancellationReason ?? null;
    this._cancellationNotes = props.cancellationNotes ?? null;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get kind(): SubscriptionKind {
    return this._kind;
  }

  get catalogItemId(): string | null {
    return this._catalogItemId;
  }

  get status(): SubscriptionStoredStatus {
    return this._status;
  }

  get billingType(): BillingType {
    return this._billingType;
  }

  get contractedPrice(): Money {
    return this._contractedPrice;
  }

  get nextDueDate(): Date | null {
    return this._nextDueDate;
  }

  get graceEndsAt(): Date | null {
    return this._graceEndsAt;
  }

  get paidUntil(): Date | null {
    return this._paidUntil;
  }

  get asaasSubscriptionId(): string {
    return this._asaasSubscriptionId;
  }

  get cardBrand(): string | null {
    return this._cardBrand;
  }

  get cardLast4(): string | null {
    return this._cardLast4;
  }

  get canceledAt(): Date | null {
    return this._canceledAt;
  }

  get cancellationReason(): string | null {
    return this._cancellationReason;
  }

  get cancellationNotes(): string | null {
    return this._cancellationNotes;
  }

  isCanceled(): boolean {
    return this._status === 'CANCELED';
  }

  static createBaseFromCheckout(input: {
    establishmentId: string;
    billingType: BillingType;
    contractedPriceCents: number;
    asaasSubscriptionId: string;
    nextDueDate: Date;
    cardBrand?: string | null;
    cardLast4?: string | null;
  }): Subscription {
    return new Subscription({
      establishmentId: input.establishmentId,
      kind: 'BASE',
      catalogItemId: null,
      status: 'ACTIVE',
      billingType: input.billingType,
      contractedPriceCents: input.contractedPriceCents,
      nextDueDate: input.nextDueDate,
      asaasSubscriptionId: input.asaasSubscriptionId,
      cardBrand: input.cardBrand ?? null,
      cardLast4: input.cardLast4 ?? null,
    });
  }

  static createModuleFromCheckout(input: {
    establishmentId: string;
    catalogItemId: string;
    billingType: BillingType;
    contractedPriceCents: number;
    asaasSubscriptionId: string;
    nextDueDate: Date;
    cardBrand?: string | null;
    cardLast4?: string | null;
  }): Subscription {
    return new Subscription({
      establishmentId: input.establishmentId,
      kind: 'MODULE',
      catalogItemId: input.catalogItemId,
      status: 'ACTIVE',
      billingType: input.billingType,
      contractedPriceCents: input.contractedPriceCents,
      nextDueDate: input.nextDueDate,
      asaasSubscriptionId: input.asaasSubscriptionId,
      cardBrand: input.cardBrand ?? null,
      cardLast4: input.cardLast4 ?? null,
    });
  }

  cancel(
    paidUntil: Date | null,
    reason?: string | null,
    notes?: string | null,
  ): void {
    this._status = 'CANCELED';
    this._paidUntil = paidUntil;
    this._canceledAt = new Date();
    this._cancellationReason = reason ?? null;
    this._cancellationNotes = notes ?? null;
    this._updatedAt = new Date();
  }

  updatePaymentMethod(input: {
    billingType: BillingType;
    cardBrand?: string | null;
    cardLast4?: string | null;
  }): void {
    this._billingType = input.billingType;
    this._cardBrand = input.cardBrand ?? null;
    this._cardLast4 = input.cardLast4 ?? null;
    this._updatedAt = new Date();
  }

  enterGrace(graceEndsAt: Date): void {
    if (this._status === 'CANCELED') {
      return;
    }

    if (this._kind !== 'BASE') {
      return;
    }

    this._status = 'GRACE';
    this._graceEndsAt = graceEndsAt;
    this._updatedAt = new Date();
  }

  confirmPayment(input: { paidAt: Date; nextDueDate?: Date | null }): void {
    if (this._status === 'CANCELED') {
      return;
    }

    this._status = 'ACTIVE';
    this._graceEndsAt = null;

    if (input.nextDueDate) {
      this._nextDueDate = input.nextDueDate;
      this._paidUntil = input.nextDueDate;
    }

    this._updatedAt = new Date();
  }

  suspend(): void {
    if (this._status === 'CANCELED') {
      return;
    }

    this._status = 'SUSPENDED';
    this._updatedAt = new Date();
  }

  toDto(): ISubscriptionDto {
    return {
      id: this.id,
      establishmentId: this._establishmentId,
      kind: this._kind,
      catalogItemId: this._catalogItemId,
      status: this._status,
      billingType: this._billingType,
      contractedPrice: this._contractedPrice.toDecimalBrl(),
      nextDueDate: formatDateOnly(this._nextDueDate),
      graceEndsAt: formatDateOnly(this._graceEndsAt),
      paidUntil: formatDateOnly(this._paidUntil),
      cardBrand: this._cardBrand,
      cardLast4: this._cardLast4,
      canceledAt: this._canceledAt?.toISOString() ?? null,
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}

function formatDateOnly(value: Date | null): string | null {
  if (!value) {
    return null;
  }

  return value.toISOString().slice(0, 10);
}
