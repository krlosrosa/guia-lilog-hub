import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import type {
  GetCheckoutSessionStatusOutput,
  IGetCheckoutSessionStatusUseCaseRequestDto,
} from '~/modules/billing/application/use-cases/get-checkout-session-status/get-checkout-session-status.interface';
import { CHECKOUT_SESSION_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';

interface FulfillmentProjection {
  billingType: BillingType | null;
  subscriptionId: string | null;
}

const NO_FULFILLMENT: FulfillmentProjection = {
  billingType: null,
  subscriptionId: null,
};

/**
 * Read side of the processing screen, which polls this every 3 seconds while
 * the payer is on the Asaas-hosted page. It reads only local rows — the
 * Checkout API has no `GET /v3/checkouts/{id}`, and the outcome reaches us
 * exclusively by webhook.
 */
@Injectable()
export class GetCheckoutSessionStatusUseCase extends AbstractUseCase<
  IGetCheckoutSessionStatusUseCaseRequestDto,
  GetCheckoutSessionStatusOutput
> {
  constructor(
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly servicePurchaseRepository: ServicePurchaseRepository,
  ) {
    super();
  }

  async execute(
    input: IGetCheckoutSessionStatusUseCaseRequestDto,
  ): Promise<GetCheckoutSessionStatusOutput> {
    const session = await this.checkoutSessionRepository.findById(
      input.sessionId,
    );

    // Ownership lives here, not in the controller, and a session outside the
    // tenant is answered exactly like one that does not exist — same reason
    // code, same status — so the response never confirms an id.
    if (!session || !isOwnedBy(session, input)) {
      return { success: false, reason: CHECKOUT_SESSION_NOT_FOUND_REASON };
    }

    const fulfillment = await this.resolveFulfillment(session);

    return {
      success: true,
      result: {
        sessionId: session.id,
        intent: session.intent,
        status: session.status,
        // The hosted URL stops being handed out as soon as the session leaves
        // PENDING: past that point it either was already paid or is dead, and
        // re-sending the payer there only produces a confusing dead end.
        checkoutUrl: session.status === 'PENDING' ? session.checkoutUrl : null,
        expiresAt: session.expiresAt.toISOString(),
        billingType: fulfillment.billingType,
        subscriptionId: fulfillment.subscriptionId,
      },
    };
  }

  /**
   * The payment method is chosen on the Asaas page, so it only exists locally
   * after the fulfillment writes the subscription (or the one-off purchase).
   * Until then both fields stay null and the screen keeps polling.
   */
  private async resolveFulfillment(
    session: CheckoutSession,
  ): Promise<FulfillmentProjection> {
    if (session.asaasSubscriptionId) {
      const subscription =
        await this.subscriptionRepository.findByAsaasSubscriptionId(
          session.asaasSubscriptionId,
        );

      if (subscription) {
        return {
          billingType: subscription.billingType,
          subscriptionId: subscription.id,
        };
      }
    }

    if (session.asaasPaymentId) {
      const servicePurchase =
        await this.servicePurchaseRepository.findByAsaasPaymentId(
          session.asaasPaymentId,
        );

      if (servicePurchase) {
        // A one-off service has no subscription to point at.
        return {
          billingType: servicePurchase.billingType,
          subscriptionId: null,
        };
      }
    }

    return NO_FULFILLMENT;
  }
}

function isOwnedBy(
  session: CheckoutSession,
  tenant: { ownerId: string; cityId: string },
): boolean {
  return session.ownerId === tenant.ownerId && session.cityId === tenant.cityId;
}
