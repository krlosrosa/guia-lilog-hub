import type { CHECKOUT_SESSION_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import type {
  CheckoutIntent,
  CheckoutSessionStatus,
} from '~/modules/billing/domain/checkout-session.types';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';
import type { EstablishmentTenantContext } from '~/modules/establishments/application/establishment-tenant.types';

export interface IGetCheckoutSessionStatusUseCaseRequestDto
  extends EstablishmentTenantContext {
  sessionId: string;
}

/**
 * Minimal projection for the polling screen. Amount, split snapshot, Asaas
 * identifiers and failure reason are deliberately left out: the screen only
 * needs to decide between "keep waiting", "go to the checkout" and "done".
 */
export interface IGetCheckoutSessionStatusUseCaseResponseDto {
  sessionId: string;
  intent: CheckoutIntent;
  status: CheckoutSessionStatus;
  /** Only filled while the session is PENDING — see the use case. */
  checkoutUrl: string | null;
  expiresAt: string;
  billingType: BillingType | null;
  subscriptionId: string | null;
}

/**
 * A session of another owner is reported as missing, never as forbidden: a 403
 * would confirm the id exists (techspec §Modelo de Ameaças, IDOR).
 */
export type GetCheckoutSessionStatusFailureReason =
  typeof CHECKOUT_SESSION_NOT_FOUND_REASON;

export type GetCheckoutSessionStatusOutput =
  | { success: true; result: IGetCheckoutSessionStatusUseCaseResponseDto }
  | { success: false; reason: GetCheckoutSessionStatusFailureReason };
