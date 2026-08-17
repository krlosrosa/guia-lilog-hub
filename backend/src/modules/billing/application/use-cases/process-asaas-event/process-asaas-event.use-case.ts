import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasSubscriptionAcl } from '~/modules/billing/application/acl/asaas-subscription.acl';
import { CheckoutSessionAcl } from '~/modules/billing/application/acl/checkout-session.acl';
import {
  SUBSCRIPTION_CREATED_EVENT,
  SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK_EVENT,
  isCheckoutWebhookEventType,
  type AsaasCheckoutWebhookEventType,
  type AsaasWebhookBody,
} from '~/modules/billing/application/gateways/asaas-webhook.types';
import { CheckoutLifecycleHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-lifecycle.handler';
import { CheckoutPaidHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/checkout-paid.handler';
import { PaymentConfirmedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-confirmed.handler';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import { PaymentOverdueHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-overdue.handler';
import {
  PaymentDeletedHandler,
  PaymentRefundedHandler,
} from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-refunded.handler';
import { SubscriptionCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/subscription-created.handler';
import { WebhookEventRepository } from '~/modules/billing/domain/webhook-event-repository.port';

export interface ProcessAsaasEventInput {
  webhookEventId: string;
}

function formatProcessingError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Unknown webhook processing error';
}

@Injectable()
export class ProcessAsaasEventUseCase extends AbstractUseCase<
  ProcessAsaasEventInput,
  void
> {
  private readonly logger = new Logger(ProcessAsaasEventUseCase.name);

  constructor(
    private readonly webhookEventRepository: WebhookEventRepository,
    private readonly paymentCreatedHandler: PaymentCreatedHandler,
    private readonly paymentConfirmedHandler: PaymentConfirmedHandler,
    private readonly paymentOverdueHandler: PaymentOverdueHandler,
    private readonly paymentRefundedHandler: PaymentRefundedHandler,
    private readonly paymentDeletedHandler: PaymentDeletedHandler,
    private readonly checkoutPaidHandler: CheckoutPaidHandler,
    private readonly checkoutLifecycleHandler: CheckoutLifecycleHandler,
    private readonly subscriptionCreatedHandler: SubscriptionCreatedHandler,
  ) {
    super();
  }

  async execute(input: ProcessAsaasEventInput): Promise<void> {
    const event = await this.webhookEventRepository.findById(
      input.webhookEventId,
    );

    if (!event) {
      return;
    }

    if (event.status === 'PROCESSED') {
      return;
    }

    const attempts = event.attempts + 1;

    try {
      await this.dispatchEvent(event.eventType, event.payload);

      await this.webhookEventRepository.markProcessed(
        event.id,
        attempts,
      );
    } catch (error) {
      await this.webhookEventRepository.markFailed(
        event.id,
        attempts,
        formatProcessingError(error),
      );
      throw error;
    }
  }

  /**
   * Roteia por família de evento ANTES de exigir `body.payment`: os eventos de
   * checkout não trazem esse objeto, e a exigência antecipada os descartava em
   * silêncio.
   */
  private async dispatchEvent(
    eventType: string,
    payload: unknown,
  ): Promise<void> {
    const body = payload as AsaasWebhookBody;

    if (isCheckoutWebhookEventType(eventType)) {
      await this.dispatchCheckoutEvent(eventType, body);
      return;
    }

    if (eventType === SUBSCRIPTION_CREATED_EVENT) {
      await this.dispatchSubscriptionCreated(body);
      return;
    }

    if (eventType === SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK_EVENT) {
      this.logger.warn(
        JSON.stringify({
          event: 'asaas_split_divergence_block',
          eventType,
          asaasEventId: body?.id ?? null,
        }),
      );
      return;
    }

    await this.dispatchPaymentEvent(eventType, body);
  }

  private async dispatchCheckoutEvent(
    eventType: AsaasCheckoutWebhookEventType,
    body: AsaasWebhookBody,
  ): Promise<void> {
    const translation = CheckoutSessionAcl.toCheckoutWebhookEvent(
      eventType,
      body,
    );

    if (!translation.ok) {
      this.logger.warn(
        JSON.stringify({
          event: 'asaas_checkout_payload_rejected',
          eventType,
          asaasEventId: body?.id ?? null,
          reason: translation.reason,
        }),
      );
      return;
    }

    if (translation.event.eventType === 'CHECKOUT_PAID') {
      await this.checkoutPaidHandler.handle(translation.event);
      return;
    }

    await this.checkoutLifecycleHandler.handle(translation.event);
  }

  private async dispatchSubscriptionCreated(
    body: AsaasWebhookBody,
  ): Promise<void> {
    const translation = AsaasSubscriptionAcl.toSubscriptionCreatedEvent(body);

    if (!translation.ok) {
      this.logger.warn(
        JSON.stringify({
          event: 'asaas_subscription_payload_rejected',
          eventType: SUBSCRIPTION_CREATED_EVENT,
          asaasEventId: body?.id ?? null,
          reason: translation.reason,
        }),
      );
      return;
    }

    await this.subscriptionCreatedHandler.handle(translation.event);
  }

  private async dispatchPaymentEvent(
    eventType: string,
    body: AsaasWebhookBody,
  ): Promise<void> {
    const payment = body?.payment;

    if (!payment?.id) {
      this.logger.debug(
        JSON.stringify({
          event: 'asaas_event_without_payment_ignored',
          eventType,
          asaasEventId: body?.id ?? null,
        }),
      );
      return;
    }

    switch (eventType) {
      case 'PAYMENT_CREATED':
        await this.paymentCreatedHandler.handle(payment);
        return;
      case 'PAYMENT_CONFIRMED':
        await this.paymentConfirmedHandler.handle(payment, 'CONFIRMED');
        return;
      case 'PAYMENT_RECEIVED':
        await this.paymentConfirmedHandler.handle(payment, 'RECEIVED');
        return;
      case 'PAYMENT_OVERDUE':
        await this.paymentOverdueHandler.handle(payment);
        return;
      case 'PAYMENT_REFUNDED':
        await this.paymentRefundedHandler.handle(payment);
        return;
      case 'PAYMENT_DELETED':
        await this.paymentDeletedHandler.handle(payment);
        return;
      default:
        return;
    }
  }
}
