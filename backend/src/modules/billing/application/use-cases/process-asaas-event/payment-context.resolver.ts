import { Injectable } from '@nestjs/common';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CheckoutFulfillmentPendingError } from '~/modules/billing/application/use-cases/process-asaas-event/checkout-fulfillment-pending.error';
import { Money } from '~/modules/billing/domain/money.vo';
import type { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import type { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { BillingType } from '~/modules/billing/domain/subscription.entity';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';

export interface ResolvedPaymentContext {
  establishmentId: string;
  cityId: string;
  subscription: Subscription | null;
  servicePurchase: ServicePurchase | null;
  amountCents: number;
  billingType: BillingType;
  dueDate: Date;
  invoiceUrl: string | null;
}

@Injectable()
export class PaymentContextResolver {
  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly servicePurchaseRepository: ServicePurchaseRepository,
    private readonly checkoutSessionRepository: CheckoutSessionRepository,
    private readonly establishmentsFacade: EstablishmentsFacade,
  ) {}

  /**
   * Devolve `null` quando a cobrança não é nossa — o retorno silencioso de
   * sempre. A exceção é a corrida de ordenação: se a cobrança aponta para uma
   * sessão de checkout ainda aberta, o objeto local está a caminho e o evento
   * precisa voltar para a fila, senão a fatura e a comissão somem.
   *
   * @throws {CheckoutFulfillmentPendingError} quando existe sessão em aberto
   * para a âncora `checkoutSession` da cobrança.
   */
  async resolve(
    payment: AsaasWebhookPaymentPayload,
  ): Promise<ResolvedPaymentContext | null> {
    const subscription = payment.subscription
      ? await this.subscriptionRepository.findByAsaasSubscriptionId(
          payment.subscription,
        )
      : null;

    const servicePurchase = payment.id
      ? await this.servicePurchaseRepository.findByAsaasPaymentId(payment.id)
      : null;

    const establishmentId =
      subscription?.establishmentId ?? servicePurchase?.establishmentId;

    if (!establishmentId) {
      await this.assertNoOpenCheckoutSession(payment);
      return null;
    }

    const establishmentContexts =
      await this.establishmentsFacade.findBillingContextsByIds([
        establishmentId,
      ]);
    const establishment = establishmentContexts.get(establishmentId);

    if (!establishment) {
      return null;
    }

    const amountCents = Money.fromDecimalBrl(payment.value ?? 0).toCents();
    const billingType = normalizeBillingType(payment.billingType);
    const dueDate = parseDateOnly(payment.dueDate ?? new Date().toISOString());

    return {
      establishmentId,
      cityId: establishment.cityId,
      subscription,
      servicePurchase,
      amountCents,
      billingType,
      dueDate,
      invoiceUrl: payment.invoiceUrl ?? null,
    };
  }

  /**
   * Sessão em aberto (`PENDING`/`PAID`) significa que o objeto local ainda vai
   * ser criado pelo evento que falta. Sessão terminal, inexistente ou cobrança
   * sem âncora seguem no retorno silencioso: nesses casos o retry não
   * convergiria e só queimaria as tentativas da fila.
   */
  private async assertNoOpenCheckoutSession(
    payment: AsaasWebhookPaymentPayload,
  ): Promise<void> {
    if (!payment.checkoutSession) {
      return;
    }

    const session = await this.checkoutSessionRepository.findByAsaasCheckoutId(
      payment.checkoutSession,
    );

    if (!session || session.isTerminal()) {
      return;
    }

    throw new CheckoutFulfillmentPendingError({
      asaasPaymentId: payment.id,
      asaasCheckoutId: payment.checkoutSession,
      checkoutSessionId: session.id,
    });
  }
}

function normalizeBillingType(
  value: AsaasWebhookPaymentPayload['billingType'],
): BillingType {
  if (value === 'CREDIT_CARD') {
    return 'CREDIT_CARD';
  }

  return 'PIX';
}

function parseDateOnly(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}
