import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AsaasWebhookPaymentPayload } from '~/modules/billing/application/gateways/asaas-webhook.types';
import type { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { PaymentCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/payment-created.handler';
import type { PaymentContextResolver } from '~/modules/billing/application/use-cases/process-asaas-event/payment-context.resolver';
import type { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import type { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const ASAAS_PAYMENT_ID = 'pay_pmleucuf86ogm7c1';
const ESTABLISHMENT_ID = 'establishment-1';
const CITY_ID = 'city-1';

function payment(
  overrides: Partial<AsaasWebhookPaymentPayload> = {},
): AsaasWebhookPaymentPayload {
  return {
    id: ASAAS_PAYMENT_ID,
    customer: 'cus_000008693695',
    checkoutSession: ASAAS_CHECKOUT_ID,
    billingType: 'PIX',
    value: 99.9,
    dueDate: '2026-09-15',
    ...overrides,
  };
}

describe('PaymentCreatedHandler', () => {
  let paymentContextResolver: { resolve: ReturnType<typeof vi.fn> };
  let invoiceRepository: {
    findByAsaasPaymentId: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let franchiseesFacade: { findActiveByCity: ReturnType<typeof vi.fn> };
  let asaasProvider: { updatePaymentSplit: ReturnType<typeof vi.fn> };
  let fulfillCheckoutSessionUseCase: { execute: ReturnType<typeof vi.fn> };
  let handler: PaymentCreatedHandler;

  beforeEach(() => {
    paymentContextResolver = { resolve: vi.fn().mockResolvedValue(null) };
    invoiceRepository = {
      findByAsaasPaymentId: vi.fn().mockResolvedValue(null),
      save: vi.fn(),
    };
    franchiseesFacade = { findActiveByCity: vi.fn().mockResolvedValue(null) };
    asaasProvider = { updatePaymentSplit: vi.fn() };
    fulfillCheckoutSessionUseCase = {
      execute: vi.fn().mockResolvedValue({
        success: false,
        reason: 'CHECKOUT_FULFILLMENT_TRIGGER_MISMATCH',
      }),
    };
    handler = new PaymentCreatedHandler(
      paymentContextResolver as unknown as PaymentContextResolver,
      invoiceRepository as unknown as InvoiceRepository,
      franchiseesFacade as unknown as FranchiseesFacade,
      asaasProvider as unknown as AsaasProvider,
      fulfillCheckoutSessionUseCase as unknown as FulfillCheckoutSessionUseCase,
    );
  });

  /**
   * Avulso não gera assinatura no Asaas, então `SUBSCRIPTION_CREATED` nunca
   * chega: esta cobrança é o único evento capaz de criar a compra local.
   */
  it('fulfills the one-off purchase before resolving the payment context', async () => {
    const servicePurchase = ServicePurchase.createPending({
      establishmentId: ESTABLISHMENT_ID,
      catalogItemId: 'catalog-item-1',
      priceCents: 9_990,
      billingType: 'PIX',
      asaasPaymentId: ASAAS_PAYMENT_ID,
    });
    fulfillCheckoutSessionUseCase.execute.mockResolvedValue({
      success: true,
      result: {
        checkoutSessionId: 'session-1',
        subscriptionId: null,
        servicePurchaseId: servicePurchase.id,
        alreadyFulfilled: false,
      },
    });
    paymentContextResolver.resolve.mockResolvedValue({
      establishmentId: ESTABLISHMENT_ID,
      cityId: CITY_ID,
      subscription: null,
      servicePurchase,
      amountCents: 9_990,
      billingType: 'PIX',
      dueDate: new Date('2026-09-15T00:00:00.000Z'),
      invoiceUrl: null,
    });

    await handler.handle(payment());

    expect(fulfillCheckoutSessionUseCase.execute).toHaveBeenCalledWith({
      trigger: 'PAYMENT_CREATED',
      asaasCheckoutId: ASAAS_CHECKOUT_ID,
      asaasSubscriptionId: null,
      asaasPaymentId: ASAAS_PAYMENT_ID,
      asaasCustomerId: 'cus_000008693695',
      billingType: 'PIX',
      nextDueDate: null,
      card: { brand: null, last4: null },
    });
    expect(invoiceRepository.save).toHaveBeenCalledTimes(1);
  });

  it('skips fulfillment for a payment without the checkout anchor', async () => {
    await handler.handle(payment({ checkoutSession: null }));

    expect(fulfillCheckoutSessionUseCase.execute).not.toHaveBeenCalled();
  });

  /**
   * Cobrança de assinatura passa por aqui na ordem medida (chega antes do
   * `SUBSCRIPTION_CREATED`): o use case a recusa pelo `trigger` e o handler
   * segue, deixando o retry do resolver cuidar da convergência.
   */
  it('leaves a subscription payment for the subscription event', async () => {
    await handler.handle(payment({ subscription: 'sub_66zib28oy2js16v6' }));

    expect(fulfillCheckoutSessionUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ asaasSubscriptionId: 'sub_66zib28oy2js16v6' }),
    );
    expect(invoiceRepository.save).not.toHaveBeenCalled();
  });

  it('propagates the retryable error raised while resolving the context', async () => {
    const retryable = new Error('CHECKOUT_FULFILLMENT_PENDING');
    paymentContextResolver.resolve.mockRejectedValue(retryable);

    await expect(handler.handle(payment())).rejects.toBe(retryable);
  });

  it('corrects the first checkout charge when payment.split is null', async () => {
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9_990,
      asaasSubscriptionId: 'sub_checkout_split',
      nextDueDate: new Date('2026-09-15T00:00:00.000Z'),
    });
    franchiseesFacade.findActiveByCity.mockResolvedValue({
      franchiseeId: '22222222-2222-4222-8222-222222222222',
      franchiseeName: 'Franquia Teste',
      commissionRate: 10,
      walletId: 'wal_000000000001',
    });
    paymentContextResolver.resolve.mockResolvedValue({
      establishmentId: ESTABLISHMENT_ID,
      cityId: CITY_ID,
      subscription,
      servicePurchase: null,
      amountCents: 9_990,
      billingType: 'PIX',
      dueDate: new Date('2026-09-15T00:00:00.000Z'),
      invoiceUrl: null,
    });

    await handler.handle(
      payment({
        subscription: 'sub_checkout_split',
        split: null,
      }),
    );

    expect(asaasProvider.updatePaymentSplit).toHaveBeenCalledWith(
      ASAAS_PAYMENT_ID,
      [{ walletId: 'wal_000000000001', percentualValue: 10 }],
    );
  });
});
