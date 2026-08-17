import { Test } from '@nestjs/testing';

import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { GetCheckoutSessionStatusUseCase } from '~/modules/billing/application/use-cases/get-checkout-session-status/get-checkout-session-status.use-case';
import { CHECKOUT_SESSION_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type { CheckoutSessionStatus } from '~/modules/billing/domain/checkout-session.types';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';

const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_OWNER_ID = '33333333-3333-4333-8333-333333333333';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_CITY_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ESTABLISHMENT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SESSION_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SUBSCRIPTION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SERVICE_PURCHASE_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const CATALOG_ITEM_ID = '11111111-1111-4111-8111-111111111111';
const ASAAS_SUBSCRIPTION_ID = 'sub_000000000001';
const ASAAS_PAYMENT_ID = 'pay_000000000001';
const CHECKOUT_URL = 'https://sandbox.asaas.com/checkoutSession/show/abc';
const EXPIRES_AT = new Date('2026-08-14T12:00:00.000Z');

describe('GetCheckoutSessionStatusUseCase', () => {
  let useCase: GetCheckoutSessionStatusUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let findByAsaasSubscriptionId: ReturnType<typeof vi.fn>;
  let findByAsaasPaymentId: ReturnType<typeof vi.fn>;

  const tenant = { ownerId: OWNER_ID, cityId: CITY_ID, sessionId: SESSION_ID };

  function buildSession(
    overrides: Partial<{
      status: CheckoutSessionStatus;
      ownerId: string;
      cityId: string;
      asaasSubscriptionId: string | null;
      asaasPaymentId: string | null;
    }> = {},
  ): CheckoutSession {
    return new CheckoutSession({
      id: SESSION_ID,
      ownerId: overrides.ownerId ?? OWNER_ID,
      establishmentId: ESTABLISHMENT_ID,
      cityId: overrides.cityId ?? CITY_ID,
      intent: 'BASE_SUBSCRIPTION',
      amountCents: 9990,
      status: overrides.status ?? 'PENDING',
      asaasCheckoutId: 'chk_000000000001',
      checkoutUrl: CHECKOUT_URL,
      asaasSubscriptionId: overrides.asaasSubscriptionId ?? null,
      asaasPaymentId: overrides.asaasPaymentId ?? null,
      expiresAt: EXPIRES_AT,
    });
  }

  beforeEach(async () => {
    findById = vi.fn().mockResolvedValue(buildSession());
    findByAsaasSubscriptionId = vi.fn().mockResolvedValue(null);
    findByAsaasPaymentId = vi.fn().mockResolvedValue(null);

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetCheckoutSessionStatusUseCase,
        { provide: CheckoutSessionRepository, useValue: { findById } },
        {
          provide: SubscriptionRepository,
          useValue: { findByAsaasSubscriptionId },
        },
        {
          provide: ServicePurchaseRepository,
          useValue: { findByAsaasPaymentId },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetCheckoutSessionStatusUseCase);
  });

  it('returns the pending session with the hosted checkout url', async () => {
    const output = await useCase.execute(tenant);

    expect(output).toEqual({
      success: true,
      result: {
        sessionId: SESSION_ID,
        intent: 'BASE_SUBSCRIPTION',
        status: 'PENDING',
        checkoutUrl: CHECKOUT_URL,
        expiresAt: EXPIRES_AT.toISOString(),
        billingType: null,
        subscriptionId: null,
      },
    });
  });

  it('reports a missing session as CHECKOUT_SESSION_NOT_FOUND', async () => {
    findById.mockResolvedValue(null);

    const output = await useCase.execute(tenant);

    expect(output).toEqual({
      success: false,
      reason: CHECKOUT_SESSION_NOT_FOUND_REASON,
    });
  });

  it('answers not found — never forbidden — for a session of another owner', async () => {
    findById.mockResolvedValue(buildSession({ ownerId: OTHER_OWNER_ID }));

    const output = await useCase.execute(tenant);

    expect(output).toEqual({
      success: false,
      reason: CHECKOUT_SESSION_NOT_FOUND_REASON,
    });
  });

  it('answers not found for a session of another city', async () => {
    findById.mockResolvedValue(buildSession({ cityId: OTHER_CITY_ID }));

    const output = await useCase.execute(tenant);

    expect(output).toEqual({
      success: false,
      reason: CHECKOUT_SESSION_NOT_FOUND_REASON,
    });
  });

  it.each<CheckoutSessionStatus>([
    'PAID',
    'FULFILLED',
    'CANCELED',
    'EXPIRED',
    'FAILED',
  ])('hides the checkout url once the session is %s', async (status) => {
    findById.mockResolvedValue(buildSession({ status }));

    const output = await useCase.execute(tenant);

    expect(output).toMatchObject({
      success: true,
      result: { status, checkoutUrl: null },
    });
  });

  it('projects the resulting subscription once the session is fulfilled', async () => {
    findById.mockResolvedValue(
      buildSession({
        status: 'FULFILLED',
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
      }),
    );
    findByAsaasSubscriptionId.mockResolvedValue(
      new Subscription({
        id: SUBSCRIPTION_ID,
        establishmentId: ESTABLISHMENT_ID,
        kind: 'BASE',
        status: 'ACTIVE',
        billingType: 'CREDIT_CARD',
        contractedPriceCents: 9990,
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
        nextDueDate: new Date('2026-09-14T00:00:00.000Z'),
      }),
    );

    const output = await useCase.execute(tenant);

    expect(output).toMatchObject({
      success: true,
      result: {
        status: 'FULFILLED',
        billingType: 'CREDIT_CARD',
        subscriptionId: SUBSCRIPTION_ID,
      },
    });
    expect(findByAsaasPaymentId).not.toHaveBeenCalled();
  });

  it('projects the billing type of a fulfilled one-off service without a subscription id', async () => {
    findById.mockResolvedValue(
      buildSession({ status: 'FULFILLED', asaasPaymentId: ASAAS_PAYMENT_ID }),
    );
    findByAsaasPaymentId.mockResolvedValue(
      new ServicePurchase({
        id: SERVICE_PURCHASE_ID,
        establishmentId: ESTABLISHMENT_ID,
        catalogItemId: CATALOG_ITEM_ID,
        priceCents: 4990,
        billingType: 'PIX',
        status: 'PAID',
        asaasPaymentId: ASAAS_PAYMENT_ID,
      }),
    );

    const output = await useCase.execute(tenant);

    expect(output).toMatchObject({
      success: true,
      result: { billingType: 'PIX', subscriptionId: null },
    });
  });

  it('keeps the projection empty while the fulfillment has not written the local rows', async () => {
    findById.mockResolvedValue(
      buildSession({
        status: 'PAID',
        asaasSubscriptionId: ASAAS_SUBSCRIPTION_ID,
      }),
    );

    const output = await useCase.execute(tenant);

    expect(output).toMatchObject({
      success: true,
      result: { billingType: null, subscriptionId: null },
    });
  });
});
