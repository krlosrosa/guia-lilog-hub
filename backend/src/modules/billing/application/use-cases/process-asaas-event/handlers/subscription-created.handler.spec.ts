import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SubscriptionCreatedWebhookEvent } from '~/modules/billing/application/acl/asaas-subscription.acl';
import type { FulfillCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/fulfill-checkout-session/fulfill-checkout-session.use-case';
import { SubscriptionCreatedHandler } from '~/modules/billing/application/use-cases/process-asaas-event/handlers/subscription-created.handler';
import type { SyncEstablishmentBillingEligibilityUseCase } from '~/modules/billing/application/use-cases/sync-establishment-billing-eligibility/sync-establishment-billing-eligibility.use-case';
import type { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

const ASAAS_CHECKOUT_ID = '5d04706d-8236-4f3a-96fa-ac4d75ae5a59';
const ASAAS_SUBSCRIPTION_ID = 'sub_66zib28oy2js16v6';

const event: SubscriptionCreatedWebhookEvent = {
  eventType: 'SUBSCRIPTION_CREATED',
  asaasEventId: 'evt_subscription_created',
  asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
  asaasCheckoutId: ASAAS_CHECKOUT_ID,
  asaasCustomerId: 'cus_000008693695',
  billingType: 'CREDIT_CARD',
  nextDueDate: new Date('2026-10-15T00:00:00.000Z'),
  card: { brand: 'MASTERCARD', last4: '4444' },
};

function legacySubscription(): Subscription {
  return Subscription.createBaseFromCheckout({
    establishmentId: 'establishment-1',
    billingType: 'PIX',
    contractedPriceCents: 9_990,
    asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
    nextDueDate: new Date('2026-09-15T00:00:00.000Z'),
  });
}

describe('SubscriptionCreatedHandler', () => {
  let subscriptionRepository: {
    findByAsaasSubscriptionId: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
  };
  let fulfillCheckoutSessionUseCase: { execute: ReturnType<typeof vi.fn> };
  let syncUseCase: { executeSafely: ReturnType<typeof vi.fn> };
  let handler: SubscriptionCreatedHandler;
  let errorLog: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    subscriptionRepository = {
      findByAsaasSubscriptionId: vi.fn().mockResolvedValue(null),
      findById: vi.fn().mockResolvedValue(
        Subscription.createBaseFromCheckout({
          establishmentId: 'establishment-1',
          billingType: 'PIX',
          contractedPriceCents: 9_990,
          asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
          nextDueDate: new Date('2026-09-15T00:00:00.000Z'),
        }),
      ),
    };
    fulfillCheckoutSessionUseCase = {
      execute: vi.fn().mockResolvedValue({
        success: true,
        result: {
          checkoutSessionId: 'session-1',
          subscriptionId: 'subscription-1',
          servicePurchaseId: null,
          alreadyFulfilled: false,
        },
      }),
    };
    syncUseCase = {
      executeSafely: vi.fn().mockResolvedValue(undefined),
    };
    handler = new SubscriptionCreatedHandler(
      subscriptionRepository as unknown as SubscriptionRepository,
      fulfillCheckoutSessionUseCase as unknown as FulfillCheckoutSessionUseCase,
      syncUseCase as unknown as SyncEstablishmentBillingEligibilityUseCase,
    );
    errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    vi.spyOn(Logger.prototype, 'debug').mockImplementation(() => {});
  });

  afterEach(() => {
    // Sem restaurar, os espiões se empilham e um teste enxerga o log do outro.
    vi.restoreAllMocks();
  });

  it('fulfills the session anchored by checkoutSession', async () => {
    await handler.handle(event);

    expect(fulfillCheckoutSessionUseCase.execute).toHaveBeenCalledWith({
      trigger: 'SUBSCRIPTION_CREATED',
      asaasCheckoutId: ASAAS_CHECKOUT_ID,
      asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
      asaasPaymentId: null,
      asaasCustomerId: 'cus_000008693695',
      billingType: 'CREDIT_CARD',
      nextDueDate: new Date('2026-10-15T00:00:00.000Z'),
      card: { brand: 'MASTERCARD', last4: '4444' },
    });
    expect(errorLog).not.toHaveBeenCalled();
    expect(syncUseCase.executeSafely).toHaveBeenCalledWith({
      establishmentIds: ['establishment-1'],
      source: 'WEBHOOK',
    });
  });

  /**
   * Assinatura criada pelo fluxo antigo (task 011), sem sessão de checkout.
   * Já está no banco: reprocessar duplicaria.
   */
  it('ignores a legacy subscription that is already known', async () => {
    subscriptionRepository.findByAsaasSubscriptionId.mockResolvedValue(
      legacySubscription(),
    );

    await handler.handle({ ...event, asaasCheckoutId: null });

    expect(fulfillCheckoutSessionUseCase.execute).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
  });

  /**
   * Dinheiro autorizado sem atribuição: cartão aceito no Asaas, nenhum
   * estabelecimento aqui. `error`, não `warn` — não há retry nem segunda âncora.
   */
  it('logs an error when the session cannot be found', async () => {
    fulfillCheckoutSessionUseCase.execute.mockResolvedValue({
      success: false,
      reason: 'CHECKOUT_SESSION_NOT_FOUND',
    });

    await handler.handle(event);

    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(errorLog.mock.calls[0][0]).toContain(
      'subscription_created_session_not_found',
    );
  });

  it('logs an error when the event carries no anchor at all', async () => {
    await handler.handle({ ...event, asaasCheckoutId: null });

    expect(fulfillCheckoutSessionUseCase.execute).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledTimes(1);
  });

  it('logs an error when fulfillment is rejected for another reason', async () => {
    fulfillCheckoutSessionUseCase.execute.mockResolvedValue({
      success: false,
      reason: 'CHECKOUT_SESSION_ALREADY_TERMINAL',
    });

    await handler.handle(event);

    expect(errorLog.mock.calls[0][0]).toContain(
      'subscription_created_fulfillment_rejected',
    );
  });

  /** Nada aqui é retentável: a fila não deve receber o evento de volta. */
  it('never throws, so the queue does not retry an unrecoverable event', async () => {
    fulfillCheckoutSessionUseCase.execute.mockResolvedValue({
      success: false,
      reason: 'CHECKOUT_SESSION_NOT_FOUND',
    });

    await expect(handler.handle(event)).resolves.toBeUndefined();
  });
});
