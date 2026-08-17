import { Injectable, Logger } from '@nestjs/common';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import {
  CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON,
  CHECKOUT_SESSION_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { Invoice } from '~/modules/billing/domain/invoice.entity';
import { buildSubscriptionSplit } from '~/modules/billing/domain/services/billing-split.service';
import { paymentSplitsMatch } from '~/modules/billing/domain/services/commission-split.service';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

@Injectable()
export class PaymentCreatedHandler {
  private readonly logger = new Logger(PaymentCreatedHandler.name);

  constructor(
    private readonly paymentContextResolver: PaymentContextResolver,
    private readonly invoiceRepository: InvoiceRepository,
    private readonly franchiseesFacade: FranchiseesFacade,
    private readonly asaasProvider: AsaasProvider,
    private readonly fulfillCheckoutSessionUseCase: FulfillCheckoutSessionUseCase,
  ) {}

  async handle(payment: AsaasWebhookPaymentPayload): Promise<void> {
    // Antes de resolver o contexto: no avulso, esta cobrança é o único evento
    // que cria a compra local, e é dela que o contexto depende.
    await this.fulfillServiceCheckout(payment);

    const context = await this.paymentContextResolver.resolve(payment);

    if (!context) {
      return;
    }

    const existing = await this.invoiceRepository.findByAsaasPaymentId(
      payment.id,
    );

    if (existing) {
      await this.reconcilePaymentSplit(payment, context.cityId);
      return;
    }

    const invoice = Invoice.mirrorFromPayment({
      asaasPaymentId: payment.id,
      subscriptionId: context.subscription?.id ?? null,
      servicePurchaseId: context.servicePurchase?.id ?? null,
      establishmentId: context.establishmentId,
      cityId: context.cityId,
      amountCents: context.amountCents,
      billingType: context.billingType,
      dueDate: context.dueDate,
      invoiceUrl: context.invoiceUrl,
    });

    await this.invoiceRepository.save(invoice);
    await this.reconcilePaymentSplit(payment, context.cityId);
  }

  /**
   * Serviço avulso não gera assinatura no Asaas, então `SUBSCRIPTION_CREATED`
   * nunca chega: a compra local nasce aqui. O use case ignora as demais
   * intenções pelo `trigger`, e uma cobrança de assinatura só passa por este
   * caminho para sair dele sem efeito.
   */
  private async fulfillServiceCheckout(
    payment: AsaasWebhookPaymentPayload,
  ): Promise<void> {
    if (!payment.checkoutSession) {
      return;
    }

    const output = await this.fulfillCheckoutSessionUseCase.execute({
      trigger: 'PAYMENT_CREATED',
      asaasCheckoutId: payment.checkoutSession,
      asaasSubscriptionId: payment.subscription ?? null,
      asaasPaymentId: payment.id,
      asaasCustomerId: payment.customer ?? null,
      billingType: payment.billingType === 'CREDIT_CARD' ? 'CREDIT_CARD' : 'PIX',
      nextDueDate: null,
      card: { brand: null, last4: null },
    });

    if (output.success) {
      return;
    }

    // Cobrança de assinatura (a intenção não é avulsa) e sessão desconhecida
    // são desfechos esperados: a primeira é cumprida pelo `SUBSCRIPTION_CREATED`,
    // a segunda já é registrada como perda pelo handler daquele evento.
    if (
      output.reason === CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH_REASON ||
      output.reason === CHECKOUT_SESSION_NOT_FOUND_REASON
    ) {
      return;
    }

    this.logger.error(
      JSON.stringify({
        event: 'service_checkout_fulfillment_rejected',
        asaasPaymentId: payment.id,
        asaasCheckoutId: payment.checkoutSession,
        reason: output.reason,
      }),
    );
  }

  private async reconcilePaymentSplit(
    payment: AsaasWebhookPaymentPayload,
    cityId: string,
  ): Promise<void> {
    const franchisee = await this.franchiseesFacade.findActiveByCity(cityId);
    const expectedSplit = buildSubscriptionSplit(franchisee);

    if (paymentSplitsMatch(payment.split, expectedSplit)) {
      return;
    }

    if (!expectedSplit?.length) {
      return;
    }

    await this.asaasProvider.updatePaymentSplit(payment.id, expectedSplit);
  }
}
