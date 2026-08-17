import { Injectable, Logger } from '@nestjs/common';

import type { CheckoutLifecycleWebhookEvent } from '~/modules/billing/application/acl/checkout-session.acl';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { resolveCheckoutSession } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/resolve-checkout-session';
import type { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutSessionTransition } from '~/modules/billing/domain/checkout-session.types';

/**
 * Fechamentos sem dinheiro: `CHECKOUT_CANCELED` e `CHECKOUT_EXPIRED` levam a
 * sessão ao estado terminal correspondente, o que libera o índice único parcial
 * e permite ao dono tentar de novo.
 */
@Injectable()
export class CheckoutLifecycleHandler {
  private readonly logger = new Logger(CheckoutLifecycleHandler.name);

  constructor(
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
  ) {}

  async handle(event: CheckoutLifecycleWebhookEvent): Promise<void> {
    const resolved = await resolveCheckoutSession(
      this.checkoutSessionRepository,
      event,
    );

    if (!resolved) {
      // Benign compared to the paid case: no money moved, and a session left
      // behind is released by the local expiration sweep anyway.
      this.logger.warn(
        JSON.stringify({
          event: 'checkout_session_not_found',
          eventType: event.eventType,
          asaasEventId: event.asaasEventId,
          asaasCheckoutId: event.asaasCheckoutId,
          externalReference: event.externalReference,
        }),
      );
      return;
    }

    const { session } = resolved;
    const transition = applyLifecycleTransition(session, event.eventType);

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
  }
}

function applyLifecycleTransition(
  session: CheckoutSession,
  eventType: CheckoutLifecycleWebhookEvent['eventType'],
): CheckoutSessionTransition {
  // `expire()` é recusado em sessão PAID de propósito (o dinheiro chegou antes
  // do prazo); `cancel()` é aceito. Ver decisions.md §Task 3.0.
  return eventType === 'CHECKOUT_CANCELED' ? session.cancel() : session.expire();
}
