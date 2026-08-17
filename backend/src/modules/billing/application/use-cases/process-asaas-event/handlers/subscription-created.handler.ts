import { Injectable, Logger } from '@nestjs/common';

import type { SubscriptionCreatedWebhookEvent } from '~/modules/billing/application/acl/asaas-subscription.acl';
import type { FulfillCheckoutSessionOutput } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.interface';
import { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import { CHECKOUT_SESSION_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';

/**
 * `SUBSCRIPTION_CREATED` é o evento que materializa a assinatura local do
 * checkout hospedado.
 *
 * Nada aqui lança: nenhum dos desfechos é retentável. A sessão é gravada
 * **antes** da chamada ao Asaas, então uma sessão que não foi encontrada agora
 * também não aparecerá na próxima tentativa — e, sem `externalReference` nos
 * eventos de assinatura, não há segunda âncora para tentar. A corrida de
 * ordenação que *é* retentável mora no `PaymentContextResolver`, do lado da
 * cobrança.
 */
@Injectable()
export class SubscriptionCreatedHandler {
  private readonly logger = new Logger(SubscriptionCreatedHandler.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly fulfillCheckoutSessionUseCase: FulfillCheckoutSessionUseCase,
    private readonly syncEstablishmentBillingEligibilityUseCase: SyncEstablishmentBillingEligibilityUseCase,
  ) {}

  async handle(event: SubscriptionCreatedWebhookEvent): Promise<void> {
    const output = await this.fulfill(event);

    if (output.success) {
      await this.syncAfterFulfillment(output.result.subscriptionId);
      return;
    }

    if (output.reason === CHECKOUT_SESSION_NOT_FOUND_REASON) {
      await this.reportUnmatchedSubscription(event);
      return;
    }

    this.logger.error(
      JSON.stringify({
        event: 'subscription_created_fulfillment_rejected',
        asaasEventId: event.asaasEventId,
        asaasSubscriptionId: event.asaasSubscriptionId,
        asaasCheckoutId: event.asaasCheckoutId,
        reason: output.reason,
      }),
    );
  }

  private async syncAfterFulfillment(
    subscriptionId: string | null,
  ): Promise<void> {
    if (!subscriptionId) {
      return;
    }

    const subscription = await this.subscriptionRepository.findById(
      subscriptionId,
    );

    if (!subscription) {
      return;
    }

    await this.syncEstablishmentBillingEligibilityUseCase.executeSafely({
      establishmentIds: [subscription.establishmentId],
      source: 'WEBHOOK',
    });
  }

  /**
   * Sem `checkoutSession` não há o que resolver: o evento é tratado como se a
   * sessão não existisse, e a mesma trilha de log decide se é legado ou perda.
   */
  private fulfill(
    event: SubscriptionCreatedWebhookEvent,
  ): Promise<FulfillCheckoutSessionOutput> {
    if (!event.asaasCheckoutId) {
      return Promise.resolve({
        success: false,
        reason: CHECKOUT_SESSION_NOT_FOUND_REASON,
      });
    }

    return this.fulfillCheckoutSessionUseCase.execute({
      trigger: 'SUBSCRIPTION_CREATED',
      asaasCheckoutId: event.asaasCheckoutId,
      asaasSubscriptionId: event.asaasSubscriptionId,
      asaasPaymentId: null,
      asaasCustomerId: event.asaasCustomerId,
      billingType: event.billingType,
      nextDueDate: event.nextDueDate,
      card: event.card,
    });
  }

  private async reportUnmatchedSubscription(
    event: SubscriptionCreatedWebhookEvent,
  ): Promise<void> {
    const known = await this.subscriptionRepository.findByAsaasSubscriptionId(
      event.asaasSubscriptionId,
    );

    if (known) {
      // Assinatura do fluxo antigo (task 011), criada por API antes do
      // checkout hospedado existir. Já está no banco: nada a fazer.
      this.logger.debug(
        JSON.stringify({
          event: 'subscription_created_already_known',
          asaasEventId: event.asaasEventId,
          asaasSubscriptionId: event.asaasSubscriptionId,
          subscriptionId: known.id,
        }),
      );
      return;
    }

    // `error`, não `warn`: é uma assinatura ativa no Asaas, com cartão já
    // aceito, que não pertence a nenhum estabelecimento aqui. Não há retry nem
    // segunda âncora — este log é a única trilha para a conciliação manual.
    this.logger.error(
      JSON.stringify({
        event: 'subscription_created_session_not_found',
        asaasEventId: event.asaasEventId,
        asaasSubscriptionId: event.asaasSubscriptionId,
        asaasCheckoutId: event.asaasCheckoutId,
      }),
    );
  }
}
