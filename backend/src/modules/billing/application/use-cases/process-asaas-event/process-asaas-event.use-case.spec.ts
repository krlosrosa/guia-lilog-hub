import { beforeEach, describe, expect, it, vi } from 'vitest';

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
import { ProcessAsaasEventUseCase } from '~/modules/billing/application/use-cases/process-asaas-event/process-asaas-event.use-case';
import type { WebhookEventRecord } from '~/modules/billing/domain/webhook-event.types';

const ASAAS_CHECKOUT_ID = '2bd251f0-09b2-44ff-8a0c-a5cb29e5bbda';
const ASAAS_SUBSCRIPTION_ID = 'sub_66zib28oy2js16v6';

describe('ProcessAsaasEventUseCase', () => {
  let useCase: ProcessAsaasEventUseCase;
  let webhookEventRepository: {
    findById: ReturnType<typeof vi.fn>;
    markProcessed: ReturnType<typeof vi.fn>;
    markFailed: ReturnType<typeof vi.fn>;
  };
  let paymentCreatedHandler: { handle: ReturnType<typeof vi.fn> };
  let paymentConfirmedHandler: { handle: ReturnType<typeof vi.fn> };
  let paymentOverdueHandler: { handle: ReturnType<typeof vi.fn> };
  let paymentRefundedHandler: { handle: ReturnType<typeof vi.fn> };
  let paymentDeletedHandler: { handle: ReturnType<typeof vi.fn> };
  let checkoutPaidHandler: { handle: ReturnType<typeof vi.fn> };
  let checkoutLifecycleHandler: { handle: ReturnType<typeof vi.fn> };
  let subscriptionCreatedHandler: { handle: ReturnType<typeof vi.fn> };

  const baseEvent: WebhookEventRecord = {
    id: 'webhook-event-id',
    asaasEventId: 'evt_001',
    eventType: 'PAYMENT_CREATED',
    payload: {
      id: 'evt_001',
      event: 'PAYMENT_CREATED',
      payment: { id: 'pay_001', value: 99.9, dueDate: '2026-08-20' },
    },
    status: 'RECEIVED',
    attempts: 0,
    error: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function checkoutEvent(eventType: string): WebhookEventRecord {
    return {
      ...baseEvent,
      asaasEventId: `evt_${eventType}`,
      eventType,
      payload: {
        id: `evt_${eventType}`,
        event: eventType,
        checkout: { id: ASAAS_CHECKOUT_ID, status: 'PAID' },
      },
    };
  }

  beforeEach(() => {
    webhookEventRepository = {
      findById: vi.fn(),
      markProcessed: vi.fn(),
      markFailed: vi.fn(),
    };
    paymentCreatedHandler = { handle: vi.fn() };
    paymentConfirmedHandler = { handle: vi.fn() };
    paymentOverdueHandler = { handle: vi.fn() };
    paymentRefundedHandler = { handle: vi.fn() };
    paymentDeletedHandler = { handle: vi.fn() };
    checkoutPaidHandler = { handle: vi.fn() };
    checkoutLifecycleHandler = { handle: vi.fn() };
    subscriptionCreatedHandler = { handle: vi.fn() };

    useCase = new ProcessAsaasEventUseCase(
      webhookEventRepository as never,
      paymentCreatedHandler as unknown as PaymentCreatedHandler,
      paymentConfirmedHandler as unknown as PaymentConfirmedHandler,
      paymentOverdueHandler as unknown as PaymentOverdueHandler,
      paymentRefundedHandler as unknown as PaymentRefundedHandler,
      paymentDeletedHandler as unknown as PaymentDeletedHandler,
      checkoutPaidHandler as unknown as CheckoutPaidHandler,
      checkoutLifecycleHandler as unknown as CheckoutLifecycleHandler,
      subscriptionCreatedHandler as unknown as SubscriptionCreatedHandler,
    );
  });

  it('routes PAYMENT_CREATED to the created handler', async () => {
    webhookEventRepository.findById.mockResolvedValue(baseEvent);

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(paymentCreatedHandler.handle).toHaveBeenCalledWith(
      (baseEvent.payload as { payment: unknown }).payment,
    );
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
  });

  it('routes PAYMENT_CONFIRMED to confirmed handler', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      eventType: 'PAYMENT_CONFIRMED',
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(paymentConfirmedHandler.handle).toHaveBeenCalledWith(
      (baseEvent.payload as { payment: unknown }).payment,
      'CONFIRMED',
    );
  });

  it('marks FAILED and rethrows when handler throws', async () => {
    webhookEventRepository.findById.mockResolvedValue(baseEvent);
    paymentCreatedHandler.handle.mockRejectedValue(new Error('boom'));

    await expect(
      useCase.execute({ webhookEventId: baseEvent.id }),
    ).rejects.toThrow('boom');

    expect(webhookEventRepository.markFailed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
      'boom',
    );
  });

  it('skips already processed events', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      status: 'PROCESSED',
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(paymentCreatedHandler.handle).not.toHaveBeenCalled();
  });

  // A partir da task 7.0 o dispatch roteia por FAMÍLIA de evento antes de exigir
  // `body.payment`. Só a família `PAYMENT_*` continua exigindo esse objeto.
  it('routes CHECKOUT_PAID to the paid handler even without body.payment', async () => {
    webhookEventRepository.findById.mockResolvedValue(
      checkoutEvent('CHECKOUT_PAID'),
    );

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(checkoutPaidHandler.handle).toHaveBeenCalledWith({
      eventType: 'CHECKOUT_PAID',
      asaasEventId: 'evt_CHECKOUT_PAID',
      asaasCheckoutId: ASAAS_CHECKOUT_ID,
      asaasCheckoutStatus: 'PAID',
      externalReference: null,
      asaasCustomerId: null,
    });
    expect(checkoutLifecycleHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
  });

  it.each(['CHECKOUT_CANCELED', 'CHECKOUT_EXPIRED'])(
    'routes %s to the lifecycle handler',
    async (eventType) => {
      webhookEventRepository.findById.mockResolvedValue(
        checkoutEvent(eventType),
      );

      await useCase.execute({ webhookEventId: baseEvent.id });

      expect(checkoutLifecycleHandler.handle).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType,
          asaasCheckoutId: ASAAS_CHECKOUT_ID,
        }),
      );
      expect(checkoutPaidHandler.handle).not.toHaveBeenCalled();
    },
  );

  it('processes a checkout event with an unusable payload without calling handlers', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...checkoutEvent('CHECKOUT_PAID'),
      payload: { id: 'evt_broken', event: 'CHECKOUT_PAID' },
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(checkoutPaidHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
    expect(webhookEventRepository.markFailed).not.toHaveBeenCalled();
  });

  // Task 8.0: `SUBSCRIPTION_CREATED` também não traz `body.payment`, e é o
  // evento que materializa a assinatura local.
  it('routes SUBSCRIPTION_CREATED to the subscription handler', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      eventType: 'SUBSCRIPTION_CREATED',
      payload: {
        id: 'evt_subscription_created',
        event: 'SUBSCRIPTION_CREATED',
        subscription: {
          id: ASAAS_SUBSCRIPTION_ID,
          customer: 'cus_000008693695',
          checkoutSession: ASAAS_CHECKOUT_ID,
          billingType: 'CREDIT_CARD',
          nextDueDate: '2026-10-15',
          creditCard: {
            creditCardNumber: '4444',
            creditCardBrand: 'MASTERCARD',
          },
        },
      },
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(subscriptionCreatedHandler.handle).toHaveBeenCalledWith({
      eventType: 'SUBSCRIPTION_CREATED',
      asaasEventId: 'evt_subscription_created',
      asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
      asaasCheckoutId: ASAAS_CHECKOUT_ID,
      asaasCustomerId: 'cus_000008693695',
      billingType: 'CREDIT_CARD',
      nextDueDate: new Date('2026-10-15T00:00:00.000Z'),
      card: { brand: 'MASTERCARD', last4: '4444' },
    });
    expect(paymentCreatedHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
  });

  it('processes a SUBSCRIPTION_CREATED with an unusable payload without calling the handler', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      eventType: 'SUBSCRIPTION_CREATED',
      payload: { id: 'evt_broken', event: 'SUBSCRIPTION_CREATED' },
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(subscriptionCreatedHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
    expect(webhookEventRepository.markFailed).not.toHaveBeenCalled();
  });

  it('accepts SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK with no business handler', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      eventType: 'SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK',
      payload: {
        id: 'evt_split_block',
        event: 'SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK',
        subscription: { id: 'sub_001' },
      },
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(paymentCreatedHandler.handle).not.toHaveBeenCalled();
    expect(checkoutPaidHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
  });

  it('still ignores a PAYMENT_* event that carries no payment object', async () => {
    webhookEventRepository.findById.mockResolvedValue({
      ...baseEvent,
      payload: { id: 'evt_no_payment', event: 'PAYMENT_CREATED' },
    });

    await useCase.execute({ webhookEventId: baseEvent.id });

    expect(paymentCreatedHandler.handle).not.toHaveBeenCalled();
    expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith(
      baseEvent.id,
      1,
    );
  });
});
