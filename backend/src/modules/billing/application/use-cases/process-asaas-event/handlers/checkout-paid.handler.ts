import { Injectable, Logger } from '@nestjs/common';

import type { CheckoutPaidWebhookEvent } from '~/modules/billing/application/acl/checkout-session.acl';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { resolveCheckoutSession } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/resolve-checkout-session';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';

/**
 * `CHECKOUT_PAID` só carrega o checkout: o `asaas_payment_id` chega depois, por
 * `PAYMENT_CREATED`/`SUBSCRIPTION_CREATED` (task 8.0). Por isso `markPaid()` é
 * chamado sem identificador de cobrança.
 */
@Injectable()
export class CheckoutPaidHandler {
  private readonly logger = new Logger(CheckoutPaidHandler.name);

  constructor(
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {}

  async handle(event: CheckoutPaidWebhookEvent): Promise<void> {
    const resolved = await resolveCheckoutSession(
      this.checkoutSessionRepository,
      event,
    );

    if (!resolved) {
      // `error`, not `warn`: an unmatched *paid* checkout is money we received
      // and cannot attribute to any establishment. Nothing downstream will
      // retry it, so this log is the only trace left for manual reconciliation.
      this.logger.error(
        JSON.stringify({
          event: 'checkout_paid_session_not_found',
          eventType: event.eventType,
          asaasEventId: event.asaasEventId,
          asaasCheckoutId: event.asaasCheckoutId,
          externalReference: event.externalReference,
        }),
      );
      return;
    }

    const { session } = resolved;

    if (resolved.healed) {
      this.logger.warn(
        JSON.stringify({
          event: 'checkout_session_recovered_by_external_reference',
          asaasEventId: event.asaasEventId,
          asaasCheckoutId: event.asaasCheckoutId,
          checkoutSessionId: session.id,
        }),
      );
    }

    // Primeiro momento em que o `cus_*` do pagador existe: ele só vira cliente
    // Asaas preenchendo a página hospedada. Gravado como auditoria (`??=` na
    // entidade, portanto idempotente), nunca como âncora de reconciliação.
    if (event.asaasCustomerId) {
      session.recordPayerCustomer(event.asaasCustomerId);
    }

    // Reentrega é no-op: a entidade devolve `{ ok: true }` sem mexer no estado
    // quando a sessão já está PAID/FULFILLED.
    const transition = session.markPaid();

    if (!transition.ok) {
      this.logger.warn(
        JSON.stringify({
          event: 'checkout_session_transition_rejected',
          eventType: event.eventType,
          asaasEventId: event.asaasEventId,
          checkoutSessionId: session.id,
          status: session.status,
          reason: transition.reason,
        }),
      );
      return;
    }

    await this.checkoutSessionRepository.save(session);

    await this.syncEstablishmentBillingEligibilityUseCase.executeSafely({
      establishmentIds: [session.establishmentId],
      source: 'WEBHOOK',
    });
  }
}
