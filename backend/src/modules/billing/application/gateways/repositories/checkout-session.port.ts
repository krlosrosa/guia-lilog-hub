import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type {
  CheckoutIntent,
  CheckoutSessionStatus,
} from '~/modules/billing/domain/checkout-session.types';

export abstract class CheckoutSessionRepository {
  abstract findById(id: string): Promise<CheckoutSession | null>;

  /**
   * Primary reconciliation anchor: the Asaas `checkoutSession` field, and the
   * `id` of the CHECKOUT_* events. There is deliberately no lookup by Asaas
   * customer — the payer only becomes a customer while filling the hosted page,
   * so that identifier does not exist when the session is created.
   */
  abstract findByAsaasCheckoutId(
    asaasCheckoutId: string,
  ): Promise<CheckoutSession | null>;

  /**
   * Guards the partial unique index before insert, so the caller can answer a
   * reason code instead of surfacing a constraint violation.
   */
  abstract findOpenByIntent(criteria: {
    establishmentId: string;
    intent: CheckoutIntent;
    catalogItemId: string | null;
  }): Promise<CheckoutSession | null>;

  abstract findByStatusAndExpiredBefore(criteria: {
    status: CheckoutSessionStatus;
    expiresBefore: Date;
  }): Promise<CheckoutSession[]>;

  abstract save(session: CheckoutSession): Promise<void>;
}
