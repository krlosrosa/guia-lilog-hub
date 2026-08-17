import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import { BillingFacade } from '~/modules/billing/application/facades/billing.facade';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { CreateCheckoutSessionUseCase } from '~/modules/billing/application/use-cases/create-checkout-session/create-checkout-session.use-case';
import {
  ASAAS_CLIENT_ERROR_REASON,
  ASAAS_TIMEOUT_REASON,
  BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON,
  BASE_SUBSCRIPTION_REQUIRED_REASON,
  CATALOG_ITEM_INVALID_TYPE_REASON,
  CATALOG_ITEM_NOT_CONTRACTABLE_REASON,
  CATALOG_ITEM_NOT_FOUND_REASON,
  CHECKOUT_SESSION_ALREADY_OPEN_REASON,
  CITY_NOT_FOUND_REASON,
  CITY_PRICE_NOT_CONFIGURED_REASON,
  MODULE_ALREADY_CONTRACTED_REASON,
  SUBSCRIPTION_FORBIDDEN_REASON,
  SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON,
  SUBSCRIPTION_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import { AsaasProviderError } from '~/modules/billing/infra/gateways/providers/asaas-http.errors';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { FranchiseesFacade } from '~/modules/franchisees/application/facades/franchisees.facade';

const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ESTABLISHMENT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const MODULE_ITEM_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SERVICE_ITEM_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SUBSCRIPTION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BASE_DOMAIN = 'exemplo.com.br';

const FRANCHISEE_WITH_WALLET = {
  franchiseeId: '33333333-3333-4333-8333-333333333333',
  franchiseeName: 'Franquia Teste',
  commissionRate: 10,
  walletId: 'wal_000000000001',
};

describe('CreateCheckoutSessionUseCase', () => {
  let useCase: CreateCheckoutSessionUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let findLocationById: ReturnType<typeof vi.fn>;
  let findActiveByCity: ReturnType<typeof vi.fn>;
  let getBillingStatus: ReturnType<typeof vi.fn>;
  let findCityPriceByCityId: ReturnType<typeof vi.fn>;
  let findCatalogItemById: ReturnType<typeof vi.fn>;
  let findSubscriptionById: ReturnType<typeof vi.fn>;
  let findByEstablishmentId: ReturnType<typeof vi.fn>;
  let findOpenByIntent: ReturnType<typeof vi.fn>;
  let saveSession: ReturnType<typeof vi.fn>;
  let createCheckout: ReturnType<typeof vi.fn>;
  let savedStatuses: string[];
  let savedSessions: CheckoutSession[];

  const moduleCatalogItem = new CatalogItem({
    id: MODULE_ITEM_ID,
    type: 'MODULE',
    name: 'Destaque Premium',
    description: 'Módulo mensal',
    priceCents: 2990,
    isActive: true,
  });

  const serviceCatalogItem = new CatalogItem({
    id: SERVICE_ITEM_ID,
    type: 'SERVICE',
    name: 'Destaque Avulso',
    description: 'Serviço único',
    priceCents: 4990,
    isActive: true,
  });

  const baseInput = {
    intent: 'BASE_SUBSCRIPTION',
    ownerId: OWNER_ID,
    cityId: CITY_ID,
    establishmentId: ESTABLISHMENT_ID,
  } as const;

  const moduleInput = {
    intent: 'MODULE',
    ownerId: OWNER_ID,
    cityId: CITY_ID,
    establishmentId: ESTABLISHMENT_ID,
    catalogItemId: MODULE_ITEM_ID,
  } as const;

  const serviceInput = {
    intent: 'SERVICE',
    ownerId: OWNER_ID,
    cityId: CITY_ID,
    establishmentId: ESTABLISHMENT_ID,
    catalogItemId: SERVICE_ITEM_ID,
  } as const;

  const paymentMethodChangeInput = {
    intent: 'PAYMENT_METHOD_CHANGE',
    ownerId: OWNER_ID,
    cityId: CITY_ID,
    subscriptionId: SUBSCRIPTION_ID,
  } as const;

  function activeBaseSubscription(): Subscription {
    return new Subscription({
      id: SUBSCRIPTION_ID,
      establishmentId: ESTABLISHMENT_ID,
      kind: 'BASE',
      status: 'ACTIVE',
      billingType: 'CREDIT_CARD',
      contractedPriceCents: 9990,
      asaasSubscriptionId: 'sub_existing',
      nextDueDate: new Date('2026-11-05T00:00:00.000Z'),
    });
  }

  beforeEach(async () => {
    resolveForOwner = vi.fn();
    findLocationById = vi.fn();
    findActiveByCity = vi.fn();
    getBillingStatus = vi.fn();
    findCityPriceByCityId = vi.fn();
    findCatalogItemById = vi.fn();
    findSubscriptionById = vi.fn();
    findByEstablishmentId = vi.fn();
    findOpenByIntent = vi.fn();
    createCheckout = vi.fn();
    savedStatuses = [];
    savedSessions = [];
    saveSession = vi.fn((session: CheckoutSession) => {
      savedStatuses.push(session.status);
      savedSessions.push(session);
      return Promise.resolve();
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateCheckoutSessionUseCase,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, fallback: number) => fallback),
            getOrThrow: vi.fn(() => BASE_DOMAIN),
          },
        },
        { provide: EstablishmentsFacade, useValue: { resolveForOwner } },
        { provide: CitiesFacade, useValue: { findLocationById } },
        { provide: FranchiseesFacade, useValue: { findActiveByCity } },
        { provide: BillingFacade, useValue: { getBillingStatus } },
        {
          provide: CityPriceRepository,
          useValue: { findByCityId: findCityPriceByCityId },
        },
        {
          provide: CatalogItemRepository,
          useValue: { findById: findCatalogItemById },
        },
        {
          provide: SubscriptionRepository,
          useValue: {
            findById: findSubscriptionById,
            findByEstablishmentId,
          },
        },
        {
          provide: CheckoutSessionRepository,
          useValue: { findOpenByIntent, save: saveSession },
        },
        { provide: AsaasProvider, useValue: { createCheckout } },
      ],
    }).compile();

    useCase = moduleRef.get(CreateCheckoutSessionUseCase);

    resolveForOwner.mockResolvedValue({
      success: true,
      establishment: new Establishment({
        id: ESTABLISHMENT_ID,
        ownerId: OWNER_ID,
        cityId: CITY_ID,
        name: 'Shop',
        slug: 'shop',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    });
    findLocationById.mockResolvedValue({
      cityId: CITY_ID,
      slug: 'saopaulo',
      hostname: null,
    });
    findActiveByCity.mockResolvedValue(null);
    getBillingStatus.mockResolvedValue(
      new Map([
        [
          ESTABLISHMENT_ID,
          {
            establishmentId: ESTABLISHMENT_ID,
            status: 'TRIAL',
            trialDaysRemaining: 10,
            paidUntil: null,
            nextDueDate: null,
            graceEndsAt: null,
            isVitrineEligible: true,
          },
        ],
      ]),
    );
    findCityPriceByCityId.mockResolvedValue(
      CityPrice.createNew({ cityId: CITY_ID, monthlyPrice: 99.9 }),
    );
    findCatalogItemById.mockImplementation((id: string) =>
      Promise.resolve(id === MODULE_ITEM_ID ? moduleCatalogItem : serviceCatalogItem),
    );
    findSubscriptionById.mockResolvedValue(activeBaseSubscription());
    findByEstablishmentId.mockResolvedValue([]);
    findOpenByIntent.mockResolvedValue(null);
    createCheckout.mockResolvedValue({
      id: '12354897-5dff-4c09-ae47-401d3ebf5c5a',
      link: 'https://sandbox.asaas.com/checkoutSession/show/12354897-5dff-4c09-ae47-401d3ebf5c5a',
      status: 'ACTIVE',
    });
  });

  describe('the four intents', () => {
    it('prices a base subscription from the city price as a recurrent card charge', async () => {
      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: true,
        result: {
          sessionId: expect.any(String),
          checkoutUrl:
            'https://sandbox.asaas.com/checkoutSession/show/12354897-5dff-4c09-ae47-401d3ebf5c5a',
          expiresAt: expect.any(String),
        },
      });
      expect(createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          chargeTypes: ['RECURRENT'],
          billingTypes: ['CREDIT_CARD'],
          items: [
            expect.objectContaining({ valueCents: 9990 }),
          ],
          subscription: expect.objectContaining({ cycle: 'MONTHLY' }),
        }),
      );
    });

    it('prices a module from the catalog item as a recurrent card charge', async () => {
      await useCase.execute(moduleInput);

      expect(createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          chargeTypes: ['RECURRENT'],
          billingTypes: ['CREDIT_CARD'],
          items: [
            {
              name: 'Módulo — Destaque Premium',
              description: 'Módulo mensal',
              valueCents: 2990,
            },
          ],
        }),
      );
    });

    it('prices a service from the catalog item as a detached charge with no subscription block', async () => {
      await useCase.execute(serviceInput);

      const payload = createCheckout.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;

      expect(payload.chargeTypes).toEqual(['DETACHED']);
      expect(payload.billingTypes).toEqual(['CREDIT_CARD', 'PIX']);
      expect(payload.items).toEqual([
        {
          name: 'Serviço — Destaque Avulso',
          description: 'Serviço único',
          valueCents: 4990,
        },
      ]);
      expect(payload).not.toHaveProperty('subscription');
    });

    it('repeats the due date in force on a payment method change instead of recalculating it', async () => {
      await useCase.execute(paymentMethodChangeInput);

      expect(createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          chargeTypes: ['RECURRENT'],
          subscription: { cycle: 'MONTHLY', nextDueDate: '2026-11-05' },
          items: [expect.objectContaining({ valueCents: 9990 })],
        }),
      );
      expect(savedSessions[0]?.replacesSubscriptionId).toBe(SUBSCRIPTION_ID);
    });
  });

  describe('the price never comes from the caller', () => {
    it('freezes the amount resolved server-side on the session', async () => {
      await useCase.execute(moduleInput);

      expect(savedSessions[0]?.amount.toCents()).toBe(2990);
    });
  });

  describe('eligibility rules inherited from the old use cases', () => {
    it('rejects an establishment that belongs to another owner', async () => {
      resolveForOwner.mockResolvedValue({
        success: false,
        reason: ESTABLISHMENT_FORBIDDEN_REASON,
      });

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: false,
        reason: ESTABLISHMENT_FORBIDDEN_REASON,
      });
      expect(createCheckout).not.toHaveBeenCalled();
      expect(saveSession).not.toHaveBeenCalled();
    });

    it('rejects an unknown establishment before any external call', async () => {
      resolveForOwner.mockResolvedValue({
        success: false,
        reason: ESTABLISHMENT_NOT_FOUND_REASON,
      });

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: false,
        reason: ESTABLISHMENT_NOT_FOUND_REASON,
      });
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it('blocks a city without a configured price', async () => {
      findCityPriceByCityId.mockResolvedValue(null);

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: false,
        reason: CITY_PRICE_NOT_CONFIGURED_REASON,
      });
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it('blocks a second base subscription when one is already active', async () => {
      findByEstablishmentId.mockResolvedValue([activeBaseSubscription()]);

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: false,
        reason: BASE_SUBSCRIPTION_ALREADY_EXISTS_REASON,
      });
    });

    it('allows a new base subscription when the previous one is canceled', async () => {
      const canceled = activeBaseSubscription();
      canceled.cancel(null);
      findByEstablishmentId.mockResolvedValue([canceled]);

      const result = await useCase.execute(baseInput);

      expect(result.success).toBe(true);
    });

    it('requires a base in force to contract a module', async () => {
      getBillingStatus.mockResolvedValue(
        new Map([
          [
            ESTABLISHMENT_ID,
            {
              establishmentId: ESTABLISHMENT_ID,
              status: 'SUSPENDED',
              trialDaysRemaining: null,
              paidUntil: null,
              nextDueDate: null,
              graceEndsAt: null,
              isVitrineEligible: false,
            },
          ],
        ]),
      );

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: BASE_SUBSCRIPTION_REQUIRED_REASON,
      });
    });

    it('requires a base in force even when the billing status is unknown', async () => {
      getBillingStatus.mockResolvedValue(new Map());

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: BASE_SUBSCRIPTION_REQUIRED_REASON,
      });
    });

    it('rejects a duplicate module for the same establishment', async () => {
      findByEstablishmentId.mockResolvedValue([
        new Subscription({
          establishmentId: ESTABLISHMENT_ID,
          kind: 'MODULE',
          catalogItemId: MODULE_ITEM_ID,
          status: 'ACTIVE',
          billingType: 'CREDIT_CARD',
          contractedPriceCents: 2990,
          asaasSubscriptionId: 'sub_module',
          nextDueDate: new Date('2026-09-13T00:00:00.000Z'),
        }),
      ]);

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: MODULE_ALREADY_CONTRACTED_REASON,
      });
    });

    it('rejects an unknown catalog item', async () => {
      findCatalogItemById.mockResolvedValue(null);

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: CATALOG_ITEM_NOT_FOUND_REASON,
      });
    });

    it.each([
      ['module', moduleInput, MODULE_ITEM_ID, 'MODULE' as const],
      ['service', serviceInput, SERVICE_ITEM_ID, 'SERVICE' as const],
    ])('rejects a deactivated %s catalog item', async (_label, input, id, type) => {
      findCatalogItemById.mockResolvedValue(
        new CatalogItem({
          id,
          type,
          name: 'Legacy Item',
          priceCents: 1990,
          isActive: false,
        }),
      );

      const result = await useCase.execute(input);

      expect(result).toEqual({
        success: false,
        reason: CATALOG_ITEM_NOT_CONTRACTABLE_REASON,
      });
    });

    it('rejects a catalog item contracted under the wrong intent', async () => {
      findCatalogItemById.mockResolvedValue(serviceCatalogItem);

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: CATALOG_ITEM_INVALID_TYPE_REASON,
      });
    });

    it('does not block a repeated one-off service purchase', async () => {
      findByEstablishmentId.mockResolvedValue([activeBaseSubscription()]);

      const result = await useCase.execute(serviceInput);

      expect(result.success).toBe(true);
    });

    it.each([
      ['unknown subscription', null],
      ['canceled subscription', 'canceled'],
    ])(
      'rejects a payment method change for a %s',
      async (_label, mode) => {
        if (mode === null) {
          findSubscriptionById.mockResolvedValue(null);
        } else {
          const canceled = activeBaseSubscription();
          canceled.cancel(null);
          findSubscriptionById.mockResolvedValue(canceled);
        }

        const result = await useCase.execute(paymentMethodChangeInput);

        expect(result).toEqual({
          success: false,
          reason: SUBSCRIPTION_NOT_FOUND_REASON,
        });
      },
    );

    it('rejects a payment method change for a subscription of another owner', async () => {
      resolveForOwner.mockResolvedValue({
        success: false,
        reason: ESTABLISHMENT_FORBIDDEN_REASON,
      });

      const result = await useCase.execute(paymentMethodChangeInput);

      expect(result).toEqual({
        success: false,
        reason: SUBSCRIPTION_FORBIDDEN_REASON,
      });
    });

    it('rejects a payment method change when there is no due date to repeat', async () => {
      findSubscriptionById.mockResolvedValue(
        new Subscription({
          id: SUBSCRIPTION_ID,
          establishmentId: ESTABLISHMENT_ID,
          kind: 'BASE',
          status: 'ACTIVE',
          billingType: 'CREDIT_CARD',
          contractedPriceCents: 9990,
          asaasSubscriptionId: 'sub_existing',
          nextDueDate: null,
        }),
      );

      const result = await useCase.execute(paymentMethodChangeInput);

      expect(result).toEqual({
        success: false,
        reason: SUBSCRIPTION_NEXT_DUE_DATE_UNAVAILABLE_REASON,
      });
    });
  });

  describe('duplicate open session', () => {
    it('refuses a second session for the same intent and item', async () => {
      findOpenByIntent.mockResolvedValue(
        CheckoutSession.open({
          ownerId: OWNER_ID,
          establishmentId: ESTABLISHMENT_ID,
          cityId: CITY_ID,
          intent: 'MODULE',
          catalogItemId: MODULE_ITEM_ID,
          amountCents: 2990,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      );

      const result = await useCase.execute(moduleInput);

      expect(result).toEqual({
        success: false,
        reason: CHECKOUT_SESSION_ALREADY_OPEN_REASON,
      });
      expect(saveSession).not.toHaveBeenCalled();
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it('looks the duplicate up by establishment, intent and catalog item', async () => {
      await useCase.execute(moduleInput);

      expect(findOpenByIntent).toHaveBeenCalledWith({
        establishmentId: ESTABLISHMENT_ID,
        intent: 'MODULE',
        catalogItemId: MODULE_ITEM_ID,
      });
    });

    it('uses a null catalog item for intents without one', async () => {
      await useCase.execute(baseInput);

      expect(findOpenByIntent).toHaveBeenCalledWith({
        establishmentId: ESTABLISHMENT_ID,
        intent: 'BASE_SUBSCRIPTION',
        catalogItemId: null,
      });
    });
  });

  describe('no payer data leaves the platform', () => {
    it('sends neither customer nor customerData', async () => {
      await useCase.execute(baseInput);

      const payload = createCheckout.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;

      expect(payload).not.toHaveProperty('customerId');
      expect(payload).not.toHaveProperty('customerData');
      expect(JSON.stringify(payload)).not.toContain('customer');
    });

    it('leaves the asaas customer id empty on the session', async () => {
      await useCase.execute(baseInput);

      expect(savedSessions[0]?.asaasCustomerId).toBeNull();
    });
  });

  describe('split snapshot', () => {
    it('sends the split and snapshots it when the city has a franchisee with a wallet', async () => {
      findActiveByCity.mockResolvedValue(FRANCHISEE_WITH_WALLET);

      await useCase.execute(baseInput);

      expect(createCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          splits: [{ walletId: 'wal_000000000001', percentageValue: 10 }],
        }),
      );
      expect(savedSessions[0]?.splitSnapshot).toEqual({
        franchiseeId: FRANCHISEE_WITH_WALLET.franchiseeId,
        walletId: 'wal_000000000001',
        percentageValue: 10,
      });
    });

    it('omits the splits key entirely when the city has no franchisee', async () => {
      await useCase.execute(baseInput);

      const payload = createCheckout.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;

      expect(payload).not.toHaveProperty('splits');
      expect(JSON.stringify(payload)).not.toContain('splits');
      expect(savedSessions[0]?.splitSnapshot).toBeNull();
    });

    it('omits the splits key when the franchisee has no wallet', async () => {
      findActiveByCity.mockResolvedValue({
        ...FRANCHISEE_WITH_WALLET,
        walletId: null,
      });

      await useCase.execute(baseInput);

      const payload = createCheckout.mock.calls[0]?.[0] as Record<
        string,
        unknown
      >;

      expect(payload).not.toHaveProperty('splits');
    });
  });

  describe('callback urls', () => {
    it('builds the three urls from the city read from the database', async () => {
      await useCase.execute(baseInput);

      const payload = createCheckout.mock.calls[0]?.[0] as {
        externalReference: string;
        callback: Record<string, string>;
      };
      const sessionId = payload.externalReference;

      expect(payload.callback).toEqual({
        successUrl: `https://saopaulo.${BASE_DOMAIN}/assinaturas/checkout/sucesso?session=${sessionId}`,
        cancelUrl: `https://saopaulo.${BASE_DOMAIN}/assinaturas/checkout/cancelado?session=${sessionId}`,
        expiredUrl: `https://saopaulo.${BASE_DOMAIN}/assinaturas/checkout/expirado?session=${sessionId}`,
      });
      expect(findLocationById).toHaveBeenCalledWith(CITY_ID);
    });

    it('prefers the custom hostname stored for the city', async () => {
      findLocationById.mockResolvedValue({
        cityId: CITY_ID,
        slug: 'saopaulo',
        hostname: 'guiasp.com.br',
      });

      await useCase.execute(baseInput);

      const payload = createCheckout.mock.calls[0]?.[0] as {
        callback: Record<string, string>;
      };

      expect(payload.callback.successUrl).toContain('https://guiasp.com.br/');
    });

    it('refuses to create the session when the city is unknown', async () => {
      findLocationById.mockResolvedValue(null);

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
      expect(saveSession).not.toHaveBeenCalled();
      expect(createCheckout).not.toHaveBeenCalled();
    });
  });

  describe('session lifecycle around the remote call', () => {
    it('persists the session PENDING before calling Asaas and carries its id as externalReference', async () => {
      createCheckout.mockImplementation(() => {
        expect(savedStatuses).toEqual(['PENDING']);
        return Promise.resolve({
          id: 'chk_1',
          link: 'https://sandbox.asaas.com/checkoutSession/show/chk_1',
          status: 'ACTIVE',
        });
      });

      const result = await useCase.execute(baseInput);

      expect(result.success).toBe(true);
      const payload = createCheckout.mock.calls[0]?.[0] as {
        externalReference: string;
      };
      expect(payload.externalReference).toBe(savedSessions[0]?.id);
    });

    it('computes expires_at from our own clock, not from the Asaas response', async () => {
      const before = Date.now();

      const result = await useCase.execute(baseInput);

      if (!result.success) {
        throw new Error('expected the session to be created');
      }

      const expiresAt = new Date(result.result.expiresAt).getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + 60 * 60_000);
      expect(expiresAt).toBeLessThanOrEqual(Date.now() + 60 * 60_000);
    });

    it('stores the checkout id and the link returned on creation', async () => {
      await useCase.execute(baseInput);

      expect(savedStatuses).toEqual(['PENDING', 'PENDING']);
      expect(savedSessions[1]?.asaasCheckoutId).toBe(
        '12354897-5dff-4c09-ae47-401d3ebf5c5a',
      );
      expect(savedSessions[1]?.checkoutUrl).toBe(
        'https://sandbox.asaas.com/checkoutSession/show/12354897-5dff-4c09-ae47-401d3ebf5c5a',
      );
    });
  });

  describe('provider failure', () => {
    it('marks the session FAILED with the reason code and never leaves it PENDING', async () => {
      createCheckout.mockRejectedValue(
        new AsaasProviderError('rejected', ASAAS_CLIENT_ERROR_REASON, false, 400),
      );

      const result = await useCase.execute(baseInput);

      expect(result).toEqual({
        success: false,
        reason: ASAAS_CLIENT_ERROR_REASON,
      });
      expect(savedStatuses).toEqual(['PENDING', 'FAILED']);
      expect(savedSessions[1]?.failureReason).toBe(ASAAS_CLIENT_ERROR_REASON);
    });

    it('accepts a new attempt after a failure', async () => {
      createCheckout.mockRejectedValueOnce(
        new AsaasProviderError('timeout', ASAAS_TIMEOUT_REASON, true),
      );

      const failed = await useCase.execute(baseInput);
      expect(failed).toEqual({ success: false, reason: ASAAS_TIMEOUT_REASON });

      // A FAILED session is terminal, so `findOpenByIntent` no longer sees it.
      const retried = await useCase.execute(baseInput);

      expect(retried.success).toBe(true);
      expect(savedSessions[0]?.id).not.toBe(savedSessions[2]?.id);
    });

    it('still marks the session FAILED and rethrows when the error is not an Asaas error', async () => {
      const unexpected = new Error('boom');
      createCheckout.mockRejectedValue(unexpected);

      await expect(useCase.execute(baseInput)).rejects.toThrow(unexpected);

      expect(savedStatuses).toEqual(['PENDING', 'FAILED']);
      expect(savedSessions[1]?.failureReason).toBe(
        'CHECKOUT_SESSION_CREATION_FAILED',
      );
    });
  });
});
