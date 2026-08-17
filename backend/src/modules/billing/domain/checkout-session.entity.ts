import {
  BaseEntity,
  type BaseEntityProps,
} from '~/common/domain/base.entity';
import {
  TERMINAL_CHECKOUT_SESSION_STATUSES,
  type CheckoutIntent,
  type CheckoutSessionStatus,
  type CheckoutSessionTransition,
  type CheckoutSplitSnapshot,
} from '~/modules/billing/domain/checkout-session.types';
import { Money } from '~/modules/billing/domain/money.vo';

export interface ICheckoutSessionEntityProps extends BaseEntityProps {
  ownerId: string;
  establishmentId: string;
  cityId: string;
  intent: CheckoutIntent;
  catalogItemId?: string | null;
  replacesSubscriptionId?: string | null;
  amountCents: number;
  asaasCustomerId?: string | null;
  asaasCheckoutId?: string | null;
  checkoutUrl?: string | null;
  status: CheckoutSessionStatus;
  splitSnapshot?: CheckoutSplitSnapshot | null;
  asaasSubscriptionId?: string | null;
  asaasPaymentId?: string | null;
  expiresAt: Date;
  fulfilledAt?: Date | null;
  failureReason?: string | null;
}

export interface ICheckoutSessionDto {
  id: string;
  intent: CheckoutIntent;
  status: CheckoutSessionStatus;
  amount: number;
  checkoutUrl: string | null;
  expiresAt: string;
  fulfilledAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

/**
 * Payment intent captured before the payer leaves for the Asaas-hosted page.
 * The Checkout API has no read endpoint (GET /v3/checkouts/{id} answers 404),
 * so this aggregate is the only place the session state exists — it advances
 * exclusively by webhook.
 */
export class CheckoutSession extends BaseEntity<ICheckoutSessionEntityProps> {
  private readonly _ownerId: string;
  private readonly _establishmentId: string;
  private readonly _cityId: string;
  private readonly _intent: CheckoutIntent;
  private readonly _catalogItemId: string | null;
  private readonly _replacesSubscriptionId: string | null;
  private readonly _amount: Money;
  private _asaasCustomerId: string | null;
  private _asaasCheckoutId: string | null;
  private _checkoutUrl: string | null;
  private _status: CheckoutSessionStatus;
  private readonly _splitSnapshot: CheckoutSplitSnapshot | null;
  private _asaasSubscriptionId: string | null;
  private _asaasPaymentId: string | null;
  private readonly _expiresAt: Date;
  private _fulfilledAt: Date | null;
  private _failureReason: string | null;

  constructor(props: ICheckoutSessionEntityProps) {
    super(props);
    this._ownerId = props.ownerId;
    this._establishmentId = props.establishmentId;
    this._cityId = props.cityId;
    this._intent = props.intent;
    this._catalogItemId = props.catalogItemId ?? null;
    this._replacesSubscriptionId = props.replacesSubscriptionId ?? null;
    this._amount = Money.fromCents(props.amountCents);
    this._asaasCustomerId = props.asaasCustomerId ?? null;
    this._asaasCheckoutId = props.asaasCheckoutId ?? null;
    this._checkoutUrl = props.checkoutUrl ?? null;
    this._status = props.status;
    this._splitSnapshot = props.splitSnapshot ?? null;
    this._asaasSubscriptionId = props.asaasSubscriptionId ?? null;
    this._asaasPaymentId = props.asaasPaymentId ?? null;
    this._expiresAt = props.expiresAt;
    this._fulfilledAt = props.fulfilledAt ?? null;
    this._failureReason = props.failureReason ?? null;
  }

  get ownerId(): string {
    return this._ownerId;
  }

  get establishmentId(): string {
    return this._establishmentId;
  }

  get cityId(): string {
    return this._cityId;
  }

  get intent(): CheckoutIntent {
    return this._intent;
  }

  get catalogItemId(): string | null {
    return this._catalogItemId;
  }

  get replacesSubscriptionId(): string | null {
    return this._replacesSubscriptionId;
  }

  get amount(): Money {
    return this._amount;
  }

  get asaasCustomerId(): string | null {
    return this._asaasCustomerId;
  }

  get asaasCheckoutId(): string | null {
    return this._asaasCheckoutId;
  }

  get checkoutUrl(): string | null {
    return this._checkoutUrl;
  }

  get status(): CheckoutSessionStatus {
    return this._status;
  }

  get splitSnapshot(): CheckoutSplitSnapshot | null {
    return this._splitSnapshot;
  }

  get asaasSubscriptionId(): string | null {
    return this._asaasSubscriptionId;
  }

  get asaasPaymentId(): string | null {
    return this._asaasPaymentId;
  }

  get expiresAt(): Date {
    return this._expiresAt;
  }

  get fulfilledAt(): Date | null {
    return this._fulfilledAt;
  }

  get failureReason(): string | null {
    return this._failureReason;
  }

  static open(input: {
    ownerId: string;
    establishmentId: string;
    cityId: string;
    intent: CheckoutIntent;
    amountCents: number;
    expiresAt: Date;
    catalogItemId?: string | null;
    replacesSubscriptionId?: string | null;
    splitSnapshot?: CheckoutSplitSnapshot | null;
  }): CheckoutSession {
    return new CheckoutSession({
      ownerId: input.ownerId,
      establishmentId: input.establishmentId,
      cityId: input.cityId,
      intent: input.intent,
      catalogItemId: input.catalogItemId ?? null,
      replacesSubscriptionId: input.replacesSubscriptionId ?? null,
      amountCents: input.amountCents,
      asaasCustomerId: null,
      status: 'PENDING',
      splitSnapshot: input.splitSnapshot ?? null,
      expiresAt: input.expiresAt,
    });
  }

  isTerminal(): boolean {
    return TERMINAL_CHECKOUT_SESSION_STATUSES.includes(this._status);
  }

  isExpiredAt(now: Date): boolean {
    return this._expiresAt.getTime() <= now.getTime();
  }

  /**
   * The payer only becomes an Asaas customer while filling the hosted page, so
   * this arrives with the webhook and is audit trail — never an anchor.
   */
  recordPayerCustomer(asaasCustomerId: string): void {
    this._asaasCustomerId ??= asaasCustomerId;
    this._updatedAt = new Date();
  }

  /** Records the identifiers returned by POST /v3/checkouts. */
  attachAsaasCheckout(input: {
    asaasCheckoutId: string;
    checkoutUrl: string | null;
  }): CheckoutSessionTransition {
    if (this.isTerminal()) {
      return { ok: false, reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL' };
    }

    this._asaasCheckoutId = input.asaasCheckoutId;
    this._checkoutUrl = input.checkoutUrl;
    this._updatedAt = new Date();
    return { ok: true };
  }

  markPaid(input: { asaasPaymentId?: string | null } = {}): CheckoutSessionTransition {
    if (this._status === 'PAID' || this._status === 'FULFILLED') {
      return { ok: true };
    }

    if (this._status !== 'PENDING') {
      return { ok: false, reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL' };
    }

    this._status = 'PAID';
    this._asaasPaymentId = input.asaasPaymentId ?? this._asaasPaymentId;
    this._updatedAt = new Date();
    return { ok: true };
  }

  /**
   * Accepts fulfillment straight from PENDING because SUBSCRIPTION_CREATED can
   * overtake CHECKOUT_PAID: an Asaas subscription only exists if the payment
   * went through, so waiting for the PAID hop would strand the session.
   */
  markFulfilled(input: {
    asaasSubscriptionId?: string | null;
    asaasPaymentId?: string | null;
    fulfilledAt?: Date;
  }): CheckoutSessionTransition {
    if (this._status === 'FULFILLED') {
      return { ok: true };
    }

    if (this._status !== 'PENDING' && this._status !== 'PAID') {
      return { ok: false, reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL' };
    }

    this._status = 'FULFILLED';
    this._asaasSubscriptionId =
      input.asaasSubscriptionId ?? this._asaasSubscriptionId;
    this._asaasPaymentId = input.asaasPaymentId ?? this._asaasPaymentId;
    this._fulfilledAt = input.fulfilledAt ?? new Date();
    this._updatedAt = new Date();
    return { ok: true };
  }

  cancel(): CheckoutSessionTransition {
    if (this._status === 'CANCELED') {
      return { ok: true };
    }

    if (this._status !== 'PENDING' && this._status !== 'PAID') {
      return { ok: false, reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL' };
    }

    this._status = 'CANCELED';
    this._updatedAt = new Date();
    return { ok: true };
  }

  /** A paid session is never expired: the money arrived before the deadline. */
  expire(): CheckoutSessionTransition {
    if (this._status === 'EXPIRED') {
      return { ok: true };
    }

    if (this._status !== 'PENDING') {
      return { ok: false, reason: 'CHECKOUT_SESSION_INVALID_TRANSITION' };
    }

    this._status = 'EXPIRED';
    this._updatedAt = new Date();
    return { ok: true };
  }

  fail(failureReason: string): CheckoutSessionTransition {
    if (this._status === 'FAILED') {
      return { ok: true };
    }

    if (this._status !== 'PENDING' && this._status !== 'PAID') {
      return { ok: false, reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL' };
    }

    this._status = 'FAILED';
    this._failureReason = failureReason;
    this._updatedAt = new Date();
    return { ok: true };
  }

  toDto(): ICheckoutSessionDto {
    return {
      id: this.id,
      intent: this._intent,
      status: this._status,
      amount: this._amount.toDecimalBrl(),
      checkoutUrl: this._checkoutUrl,
      expiresAt: this._expiresAt.toISOString(),
      fulfilledAt: this._fulfilledAt?.toISOString() ?? null,
      failureReason: this._failureReason,
      createdAt: this._createdAt.toISOString(),
    };
  }
}
