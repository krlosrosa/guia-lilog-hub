import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { vi } from 'vitest';

import { AppModule } from '~/app.module';
import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { DrizzleService } from '~/core/database/drizzle.service';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type {
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSubscription,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  ListPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import { CheckoutSessionRepository } from '~/modules/billing/application/gateways/repositories/checkout-session.port';
import { ProcessAsaasEventUseCase } from '~/modules/billing/application/use-cases/process-asaas-event/process-asaas-event.use-case';
import { AsaasCustomerRepository } from '~/modules/billing/domain/asaas-customer-repository.port';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';
import { CheckoutSession } from '~/modules/billing/domain/checkout-session.entity';
import type {
  CheckoutIntent,
  CheckoutSessionStatus,
} from '~/modules/billing/domain/checkout-session.types';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import { CommissionRepository } from '~/modules/billing/domain/commission-repository.port';
import { Commission } from '~/modules/billing/domain/commission.entity';
import { InvoiceRepository } from '~/modules/billing/domain/invoice-repository.port';
import { Invoice } from '~/modules/billing/domain/invoice.entity';
import { ServicePurchase } from '~/modules/billing/domain/service-purchase.entity';
import {
  ServicePurchaseRepository,
  SubscriptionRepository,
} from '~/modules/billing/domain/subscription-repository.port';
import { Subscription } from '~/modules/billing/domain/subscription.entity';
import {
  WebhookEventRepository,
  type CreateWebhookEventInput,
  type CreateWebhookEventResult,
} from '~/modules/billing/domain/webhook-event-repository.port';
import type { WebhookEventRecord } from '~/modules/billing/domain/webhook-event.types';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  FranchiseeRepository,
  type ActiveFranchiseeByCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

const WEBHOOK_TOKEN = process.env.ASAAS_WEBHOOK_TOKEN ?? 'test-asaas-webhook-token';
const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ESTABLISHMENT_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SERVICE_CATALOG_ITEM_ID = '11111111-1111-4111-8111-111111111113';
const MODULE_CATALOG_ITEM_ID = '11111111-1111-4111-8111-111111111112';
const FRANCHISEE_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_WALLET_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';

class FakeAsaasProvider extends AsaasProvider {
  readonly updatePaymentSplitCalls: Array<{ id: string; split: SplitInput[] }> =
    [];

  readonly updateSubscriptionSplitCalls: Array<{
    id: string;
    split: SplitInput[];
  }> = [];

  async ensureCustomer(
    input: EnsureCustomerInput,
  ): Promise<{ customerId: string }> {
    return { customerId: `cus_${input.externalReference ?? 'anonymous'}` };
  }

  async createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<AsaasSubscription> {
    return {
      id: `sub_${input.externalReference ?? crypto.randomUUID()}`,
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      cycle: 'MONTHLY',
      status: 'ACTIVE',
      nextDueDate: input.nextDueDate,
    };
  }

  async updateSubscriptionSplit(id: string, split: SplitInput[]): Promise<void> {
    this.updateSubscriptionSplitCalls.push({ id, split });
    return undefined;
  }

  async cancelSubscription(_id: string): Promise<void> {
    return undefined;
  }

  async createPayment(input: CreatePaymentInput): Promise<AsaasPayment> {
    return {
      id: `pay_${input.externalReference ?? crypto.randomUUID()}`,
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      status: 'PENDING',
      dueDate: input.dueDate,
    };
  }

  async updatePaymentSplit(id: string, split: SplitInput[]): Promise<void> {
    this.updatePaymentSplitCalls.push({ id, split });
    return undefined;
  }

  async createCheckout(_input: CreateCheckoutInput): Promise<AsaasCheckout> {
    throw new Error('Not implemented');
  }

  async cancelCheckout(_checkoutId: string): Promise<void> {
    throw new Error('Not implemented');
  }

  async listCustomerPayments(
    _query: ListCustomerPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    return [];
  }

  async listPayments(
    _query: ListPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    return [];
  }
}

class InMemoryWebhookEventRepository extends WebhookEventRepository {
  readonly events = new Map<string, WebhookEventRecord>();

  async createIfAbsent(
    input: CreateWebhookEventInput,
  ): Promise<CreateWebhookEventResult> {
    for (const event of this.events.values()) {
      if (event.asaasEventId === input.asaasEventId) {
        return { created: false, event };
      }
    }

    const event: WebhookEventRecord = {
      id: crypto.randomUUID(),
      asaasEventId: input.asaasEventId,
      eventType: input.eventType,
      payload: input.payload,
      status: 'RECEIVED',
      attempts: 0,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.events.set(event.id, event);
    return { created: true, event };
  }

  async findById(id: string): Promise<WebhookEventRecord | null> {
    return this.events.get(id) ?? null;
  }

  async markProcessed(id: string, attempts: number): Promise<void> {
    const event = this.events.get(id);
    if (!event) {
      return;
    }

    this.events.set(id, {
      ...event,
      status: 'PROCESSED',
      attempts,
      error: null,
      updatedAt: new Date(),
    });
  }

  async markFailed(
    id: string,
    attempts: number,
    errorMessage: string,
  ): Promise<void> {
    const event = this.events.get(id);
    if (!event) {
      return;
    }

    this.events.set(id, {
      ...event,
      status: 'FAILED',
      attempts,
      error: errorMessage,
      updatedAt: new Date(),
    });
  }
}

class InMemoryCheckoutSessionRepository extends CheckoutSessionRepository {
  readonly sessions = new Map<string, CheckoutSession>();

  async findById(id: string): Promise<CheckoutSession | null> {
    return this.sessions.get(id) ?? null;
  }

  async findByAsaasCheckoutId(
    asaasCheckoutId: string,
  ): Promise<CheckoutSession | null> {
    for (const session of this.sessions.values()) {
      if (session.asaasCheckoutId === asaasCheckoutId) {
        return session;
      }
    }

    return null;
  }

  async findOpenByIntent(): Promise<CheckoutSession | null> {
    return null;
  }

  async findByStatusAndExpiredBefore(): Promise<CheckoutSession[]> {
    return [];
  }

  async save(session: CheckoutSession): Promise<void> {
    this.sessions.set(session.id, session);
  }
}

class InMemoryCommissionRepository extends CommissionRepository {
  readonly commissions = new Map<string, Commission>();

  async findByInvoiceId(invoiceId: string): Promise<Commission | null> {
    for (const commission of this.commissions.values()) {
      if (commission.invoiceId === invoiceId) {
        return commission;
      }
    }

    return null;
  }

  async insert(commission: Commission): Promise<void> {
    for (const existing of this.commissions.values()) {
      if (existing.invoiceId === commission.invoiceId) {
        return;
      }
    }

    this.commissions.set(commission.id, commission);
  }

  async save(commission: Commission): Promise<void> {
    this.commissions.set(commission.id, commission);
  }

  async listByFranchisee() {
    return {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
  }

  async getSummaryByFranchisee() {
    return {
      commissionedRevenue: 0,
      receivedRevenue: 0,
      confirmedRevenue: 0,
      payingClientsCount: 0,
    };
  }
}

class InMemoryInvoiceRepository extends InvoiceRepository {
  readonly invoices = new Map<string, Invoice>();

  async findById(id: string): Promise<Invoice | null> {
    return this.invoices.get(id) ?? null;
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<Invoice | null> {
    for (const invoice of this.invoices.values()) {
      if (invoice.asaasPaymentId === asaasPaymentId) {
        return invoice;
      }
    }

    return null;
  }

  async listByEstablishment() {
    return {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      summary: {
        paidTotalLast12Months: 0,
        paidCountLast12Months: 0,
        openTotal: 0,
        openCount: 0,
        nextScheduledDueDate: null,
        nextScheduledAmount: null,
      },
    };
  }

  async save(invoice: Invoice): Promise<void> {
    this.invoices.set(invoice.id, invoice);
  }
}

class InMemorySubscriptionRepository extends SubscriptionRepository {
  private readonly store = new Map<string, Subscription>();

  async findById(id: string): Promise<Subscription | null> {
    return this.store.get(id) ?? null;
  }

  async findByAsaasSubscriptionId(
    asaasSubscriptionId: string,
  ): Promise<Subscription | null> {
    for (const subscription of this.store.values()) {
      if (subscription.asaasSubscriptionId === asaasSubscriptionId) {
        return subscription;
      }
    }

    return null;
  }

  async save(subscription: Subscription): Promise<void> {
    this.store.set(subscription.id, subscription);
  }

  async findBaseByEstablishmentIds(
    establishmentIds: string[],
  ): Promise<Map<string, Subscription>> {
    const result = new Map<string, Subscription>();

    for (const subscription of this.store.values()) {
      if (
        subscription.kind === 'BASE' &&
        establishmentIds.includes(subscription.establishmentId)
      ) {
        result.set(subscription.establishmentId, subscription);
      }
    }

    return result;
  }

  async findByEstablishmentId(
    establishmentId: string,
  ): Promise<Subscription[]> {
    return [...this.store.values()].filter(
      (subscription) => subscription.establishmentId === establishmentId,
    );
  }

  async findBillableByCityId(cityId: string): Promise<Subscription[]> {
    return [...this.store.values()].filter(
      (subscription) =>
        subscription.status !== 'CANCELED' &&
        subscription.establishmentId === ESTABLISHMENT_ID &&
        cityId === CITY_ID,
    );
  }

  async findBaseInGraceWithExpiredGraceEnd(
    asOfDate: Date,
  ): Promise<Subscription[]> {
    const asOfDay = asOfDate.toISOString().slice(0, 10);

    return [...this.store.values()].filter((subscription) => {
      if (subscription.kind !== 'BASE' || subscription.status !== 'GRACE') {
        return false;
      }

      const graceEndsAt = subscription.graceEndsAt;
      if (!graceEndsAt) {
        return false;
      }

      return graceEndsAt.toISOString().slice(0, 10) < asOfDay;
    });
  }
}

class InMemoryServicePurchaseRepository extends ServicePurchaseRepository {
  private readonly store = new Map<string, ServicePurchase>();

  async findByEstablishmentId(establishmentId: string) {
    return [...this.store.values()]
      .filter((purchase) => purchase.establishmentId === establishmentId)
      .map((purchase) => ({
        id: purchase.id,
        establishmentId: purchase.establishmentId,
        catalogItemId: purchase.catalogItemId,
        catalogItemName: 'Serviço avulso',
        priceCents: purchase.price.toCents(),
        billingType: purchase.billingType,
        status: purchase.status,
      }));
  }

  async findByAsaasPaymentId(
    asaasPaymentId: string,
  ): Promise<ServicePurchase | null> {
    for (const purchase of this.store.values()) {
      if (purchase.asaasPaymentId === asaasPaymentId) {
        return purchase;
      }
    }

    return null;
  }

  async save(servicePurchase: ServicePurchase): Promise<void> {
    this.store.set(servicePurchase.id, servicePurchase);
  }
}

describe('Asaas webhook (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let webhookEventRepository: InMemoryWebhookEventRepository;
  let invoiceRepository: InMemoryInvoiceRepository;
  let subscriptionRepository: InMemorySubscriptionRepository;
  let servicePurchaseRepository: InMemoryServicePurchaseRepository;
  let commissionRepository: InMemoryCommissionRepository;
  let checkoutSessionRepository: InMemoryCheckoutSessionRepository;
  let fakeAsaasProvider: FakeAsaasProvider;
  let franchiseeRepository: {
    setActiveByCity: (value: ActiveFranchiseeByCityDto | null) => void;
  };

  const owner = EstablishmentOwner.createNew({
    userId: OWNER_USER_ID,
    name: 'Owner Name',
  });

  beforeAll(async () => {
    webhookEventRepository = new InMemoryWebhookEventRepository();
    invoiceRepository = new InMemoryInvoiceRepository();
    subscriptionRepository = new InMemorySubscriptionRepository();
    servicePurchaseRepository = new InMemoryServicePurchaseRepository();
    commissionRepository = new InMemoryCommissionRepository();
    checkoutSessionRepository = new InMemoryCheckoutSessionRepository();
    fakeAsaasProvider = new FakeAsaasProvider();

    const cityRepository = {
      findById: vi.fn(async (id: string) =>
        id === CITY_ID
          ? new City({
              id: CITY_ID,
              name: 'Curitiba',
              stateCode: 'PR',
              slug: 'curitiba-pr',
              country: 'Brasil',
              isActive: true,
            })
          : null,
      ),
    };

    const cityPriceRepository = {
      findByCityId: vi.fn(async (cityId: string) =>
        cityId === CITY_ID
          ? new CityPrice({
              cityId: CITY_ID,
              monthlyPriceCents: 9990,
            })
          : null,
      ),
      findByCityIds: vi.fn(async (cityIds: string[]) => {
        const map = new Map();
        if (cityIds.includes(CITY_ID)) {
          map.set(
            CITY_ID,
            new CityPrice({ cityId: CITY_ID, monthlyPriceCents: 9990 }),
          );
        }
        return map;
      }),
      save: vi.fn(),
      cityExists: vi.fn(async () => true),
      getCityPriceDetail: vi.fn(),
      listCityPricing: vi.fn(),
    };

    const establishment = new Establishment({
      id: ESTABLISHMENT_ID,
      ownerId: owner.id,
      cityId: CITY_ID,
      name: 'Webhook Shop',
      slug: 'webhook-shop',
      isComplete: true,
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86_400_000),
    });

    const establishmentRepository = {
      findById: vi.fn(async (id: string) =>
        id === ESTABLISHMENT_ID ? establishment : null,
      ),
      findByIds: vi.fn(async (ids: string[]) => {
        const map = new Map<string, Establishment>();
        if (ids.includes(ESTABLISHMENT_ID)) {
          map.set(ESTABLISHMENT_ID, establishment);
        }
        return map;
      }),
      findByIdForOwner: vi.fn(async (id: string, ownerId: string) =>
        id === ESTABLISHMENT_ID && ownerId === owner.id ? establishment : null,
      ),
      save: vi.fn(async (item: Establishment) => item),
      existsSlugInCity: vi.fn(async () => false),
      listSlugsByCity: vi.fn(async () => []),
      list: vi.fn(async () => ({ items: [], total: 0 })),
    };

    const catalogItemRepository = {
      findById: vi.fn(async (id: string) => {
        if (id === SERVICE_CATALOG_ITEM_ID) {
          return new CatalogItem({
            id: SERVICE_CATALOG_ITEM_ID,
            type: 'SERVICE',
            name: 'Banner Avulso',
            description: 'Serviço único',
            priceCents: 4990,
            isActive: true,
          });
        }

        if (id === MODULE_CATALOG_ITEM_ID) {
          return new CatalogItem({
            id: MODULE_CATALOG_ITEM_ID,
            type: 'MODULE',
            name: 'Módulo Premium',
            description: 'Módulo mensal',
            priceCents: 4990,
            isActive: true,
          });
        }

        return null;
      }),
      save: vi.fn(),
      list: vi.fn(async () => ({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 1 } })),
    };

    const activeFranchiseeState: { value: ActiveFranchiseeByCityDto | null } = {
      value: {
        franchiseeId: FRANCHISEE_ID,
        franchiseeName: 'Franquia Teste',
        commissionRate: 10,
        walletId: FRANCHISEE_WALLET_ID,
      },
    };

    franchiseeRepository = {
      setActiveByCity(value: ActiveFranchiseeByCityDto | null) {
        activeFranchiseeState.value = value;
      },
    };

    const usersByEmail = new Map([
      [
        SUPER_ADMIN_EMAIL,
        new User({
          id: SUPER_ADMIN_ID,
          email: SUPER_ADMIN_EMAIL,
          passwordHash: '$2b$12$hashed',
          role: 'SUPER_ADMIN',
        }),
      ],
      [
        OWNER_EMAIL,
        new User({
          id: OWNER_USER_ID,
          email: OWNER_EMAIL,
          passwordHash: null,
          authProvider: 'GOOGLE',
          externalId: 'google-sub-owner',
          role: 'ESTABLISHMENT_OWNER',
        }),
      ],
    ]);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(UserRepository)
      .useValue({
        findByEmail: vi.fn(async (email: string) => usersByEmail.get(email) ?? null),
        findById: vi.fn(async (id: string) => {
          for (const user of usersByEmail.values()) {
            if (user.id === id) {
              return user;
            }
          }
          return null;
        }),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue({
        findByUserId: vi.fn(async () => owner),
        save: vi.fn(async (item: EstablishmentOwner) => item),
      })
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
      .overrideProvider(CityPriceRepository)
      .useValue(cityPriceRepository)
      .overrideProvider(EstablishmentRepository)
      .useValue(establishmentRepository)
      .overrideProvider(SubscriptionRepository)
      .useValue(subscriptionRepository)
      .overrideProvider(ServicePurchaseRepository)
      .useValue(servicePurchaseRepository)
      .overrideProvider(CatalogItemRepository)
      .useValue(catalogItemRepository)
      .overrideProvider(FranchiseeRepository)
      .useValue({
        findActiveByCity: vi.fn(async () => activeFranchiseeState.value),
        findById: vi.fn(async () =>
          new Franchisee({
            id: FRANCHISEE_ID,
            userId: '55555555-5555-4555-8555-555555555555',
            name: 'Franqueado',
            phone: '41999999999',
            commissionRate: 10,
            isActive: true,
            asaasWalletId: FRANCHISEE_WALLET_ID,
          }),
        ),
        save: vi.fn(),
        list: vi.fn(async () => ({ items: [], total: 0 })),
        listCitiesByFranchiseeId: vi.fn(async () => []),
        hasActiveFranchiseeOnCity: vi.fn(async () => true),
        listActiveWithoutWallet: vi.fn(async () => []),
        existsWalletId: vi.fn(async () => false),
      })
      .overrideProvider(AsaasProvider)
      .useValue(fakeAsaasProvider)
      .overrideProvider(AsaasCustomerRepository)
      .useValue({
        findByOwnerId: vi.fn(async () => ({
          ownerId: OWNER_USER_ID,
          asaasCustomerId: 'cus_owner',
        })),
        save: vi.fn(),
      } satisfies Partial<AsaasCustomerRepository>)
      .overrideProvider(WebhookEventRepository)
      .useValue(webhookEventRepository)
      .overrideProvider(InvoiceRepository)
      .useValue(invoiceRepository)
      .overrideProvider(CommissionRepository)
      .useValue(commissionRepository)
      .overrideProvider(CheckoutSessionRepository)
      .useValue(checkoutSessionRepository)
      .overrideProvider(SplitSyncJobEnqueuer)
      .useValue({ enqueueForCities: vi.fn(async () => undefined) })
      .overrideProvider(PasswordHasher)
      .useValue({
        compare: vi.fn(async () => true),
        hash: vi.fn(async (plain: string) => `hashed:${plain}`),
      })
      .overrideProvider(LoginLockService)
      .useValue({
        isLocked: vi.fn().mockResolvedValue(false),
        recordFailure: vi.fn(),
        clearFailures: vi.fn(),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    jwtService = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  function tokenFor(user: {
    id: string;
    email: string;
    role: 'SUPER_ADMIN' | 'ESTABLISHMENT_OWNER';
  }): string {
    return jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  async function subscribeEstablishment(): Promise<{
    subscription: Subscription;
    asaasSubscriptionId: string;
  }> {
    const subscription = await seedSubscription('sub_duplicate_flow_001');

    return {
      subscription,
      asaasSubscriptionId: subscription.asaasSubscriptionId,
    };
  }

  async function seedSubscription(
    asaasSubscriptionId: string,
  ): Promise<Subscription> {
    const existing = (
      await subscriptionRepository.findByEstablishmentId(ESTABLISHMENT_ID)
    ).find((item) => item.kind === 'BASE' && !item.isCanceled());

    if (existing) {
      return existing;
    }

    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId,
      nextDueDate: new Date('2026-08-20T00:00:00.000Z'),
    });
    await subscriptionRepository.save(subscription);
    return subscription;
  }

  function postWebhook(body: Record<string, unknown>, token?: string) {
    const req = request(app.getHttpServer())
      .post('/api/v1/billing/webhooks/asaas')
      .send(body);

    if (token !== undefined) {
      req.set(ASAAS_WEBHOOK_ACCESS_TOKEN_HEADER, token);
    }

    return req;
  }

  it('rejects webhook requests without a valid token', async () => {
    await postWebhook(
      {
        id: 'evt_unauthorized',
        event: 'PAYMENT_CREATED',
        payment: { id: 'pay_unauthorized', value: 10, dueDate: '2026-08-20' },
      },
      'invalid-token',
    ).expect(401);

    expect(webhookEventRepository.events.size).toBe(0);
  });

  it('scenario 5 — duplicate webhook event id produces a single effect', async () => {
    const { asaasSubscriptionId } = await subscribeEstablishment();
    const paymentId = 'pay_duplicate_001';
    const eventId = 'evt_duplicate_001';

    const payload = {
      id: eventId,
      event: 'PAYMENT_CREATED',
      payment: {
        id: paymentId,
        subscription: asaasSubscriptionId,
        billingType: 'PIX',
        value: 99.9,
        dueDate: '2026-08-20',
        invoiceUrl: 'https://sandbox.asaas.com/i/duplicate',
      },
    };

    await postWebhook(payload, WEBHOOK_TOKEN).expect(200);
    await postWebhook(payload, WEBHOOK_TOKEN).expect(200);

    expect(webhookEventRepository.events.size).toBe(1);

    const invoices = [...invoiceRepository.invoices.values()].filter(
      (invoice) => invoice.asaasPaymentId === paymentId,
    );
    expect(invoices).toHaveLength(1);

    const confirmPayload = {
      id: 'evt_duplicate_confirm',
      event: 'PAYMENT_CONFIRMED',
      payment: {
        id: paymentId,
        subscription: asaasSubscriptionId,
        billingType: 'PIX',
        value: 99.9,
        dueDate: '2026-08-20',
        confirmedDate: '2026-08-20',
      },
    };

    await postWebhook(confirmPayload, WEBHOOK_TOKEN).expect(200);
    await postWebhook(confirmPayload, WEBHOOK_TOKEN).expect(200);

    expect(
      [...webhookEventRepository.events.values()].filter(
        (event) => event.asaasEventId === 'evt_duplicate_confirm',
      ),
    ).toHaveLength(1);

    const subscription = await subscriptionRepository.findByAsaasSubscriptionId(
      asaasSubscriptionId,
    );
    expect(subscription?.status).toBe('ACTIVE');

    const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
    expect(invoice?.status).toBe('CONFIRMED');
  });

  it('scenario 6 — overdue enters grace and confirmation reactivates suspended subscription', async () => {
    const asaasSubscriptionId = 'sub_scenario_6';
    const subscription = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId,
      nextDueDate: new Date('2026-08-01T00:00:00.000Z'),
    });
    await subscriptionRepository.save(subscription);

    const paymentId = 'pay_overdue_001';

    await postWebhook(
      {
        id: 'evt_overdue_001',
        event: 'PAYMENT_OVERDUE',
        payment: {
          id: paymentId,
          subscription: asaasSubscriptionId,
          billingType: 'PIX',
          value: 99.9,
          dueDate: '2026-08-01',
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    const overdueSubscription =
      await subscriptionRepository.findByAsaasSubscriptionId(asaasSubscriptionId);
    expect(overdueSubscription?.status).toBe('GRACE');
    expect(overdueSubscription?.graceEndsAt).not.toBeNull();

    overdueSubscription?.suspend();
    await subscriptionRepository.save(overdueSubscription!);

    const suspended = await subscriptionRepository.findById(subscription.id);
    expect(suspended?.status).toBe('SUSPENDED');

    await postWebhook(
      {
        id: 'evt_confirm_reactivate',
        event: 'PAYMENT_CONFIRMED',
        payment: {
          id: paymentId,
          subscription: asaasSubscriptionId,
          billingType: 'PIX',
          value: 99.9,
          dueDate: '2026-08-01',
          confirmedDate: '2026-08-13',
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    const reactivated =
      await subscriptionRepository.findByAsaasSubscriptionId(asaasSubscriptionId);
    expect(reactivated?.status).toBe('ACTIVE');
    expect(reactivated?.graceEndsAt).toBeNull();
  });

  it('marks service purchase as PAID on payment confirmation', async () => {
    const asaasCheckoutId = 'c0516d6e-7f80-4192-83a4-5566778899bb';
    const asaasPaymentId = 'pay_service_paid_confirm';
    await seedCheckoutSession(asaasCheckoutId, {
      intent: 'SERVICE',
      catalogItemId: SERVICE_CATALOG_ITEM_ID,
      amountCents: 4990,
    });

    await postWebhook(
      paymentCreatedBody('evt_service_paid_created', {
        id: asaasPaymentId,
        billingType: 'PIX',
        value: 49.9,
        checkoutSession: asaasCheckoutId,
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    await postWebhook(
      {
        id: 'evt_service_paid',
        event: 'PAYMENT_CONFIRMED',
        payment: {
          id: asaasPaymentId,
          billingType: 'PIX',
          value: 49.9,
          dueDate: '2026-08-20',
          confirmedDate: '2026-08-20',
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    const purchase = await servicePurchaseRepository.findByAsaasPaymentId(
      asaasPaymentId,
    );
    expect(purchase?.status).toBe('PAID');
  });

  it('scenario 4/6 — registers pending commission from effective split on confirmation', async () => {
    const subscription = await seedSubscription('sub_commission_001');
    const asaasSubscriptionId = subscription.asaasSubscriptionId;
    const paymentId = 'pay_commission_001';

    await postWebhook(
      {
        id: 'evt_commission_created',
        event: 'PAYMENT_CREATED',
        payment: {
          id: paymentId,
          subscription: asaasSubscriptionId,
          billingType: 'PIX',
          value: 99.9,
          dueDate: '2026-08-20',
          split: [
            {
              walletId: FRANCHISEE_WALLET_ID,
              percentualValue: 10,
              totalValue: 9.99,
            },
          ],
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    await postWebhook(
      {
        id: 'evt_commission_confirmed',
        event: 'PAYMENT_CONFIRMED',
        payment: {
          id: paymentId,
          subscription: asaasSubscriptionId,
          billingType: 'PIX',
          value: 99.9,
          dueDate: '2026-08-20',
          confirmedDate: '2026-08-20',
          split: [
            {
              walletId: FRANCHISEE_WALLET_ID,
              percentualValue: 10,
              totalValue: 9.99,
            },
          ],
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
    expect(invoice).not.toBeNull();

    const commission = await commissionRepository.findByInvoiceId(invoice!.id);
    expect(commission?.status).toBe('PENDING');
    expect(commission?.amount.toDecimalBrl()).toBe(9.99);
    expect(commission?.rate).toBe(10);
  });

  it('scenario 8 — city without franchisee creates no commission', async () => {
    franchiseeRepository.setActiveByCity(null);

    try {
      const subscription = await seedSubscription('sub_no_franchisee_001');
      const asaasSubscriptionId = subscription.asaasSubscriptionId;
      const paymentId = 'pay_no_franchisee_001';

      await postWebhook(
        {
          id: 'evt_no_franchisee_confirmed',
          event: 'PAYMENT_CONFIRMED',
          payment: {
            id: paymentId,
            subscription: asaasSubscriptionId,
            billingType: 'PIX',
            value: 99.9,
            dueDate: '2026-08-20',
            confirmedDate: '2026-08-20',
          },
        },
        WEBHOOK_TOKEN,
      ).expect(200);

      const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
      expect(invoice).not.toBeNull();

      const commission = await commissionRepository.findByInvoiceId(invoice!.id);
      expect(commission).toBeNull();
    } finally {
      franchiseeRepository.setActiveByCity({
        franchiseeId: FRANCHISEE_ID,
        franchiseeName: 'Franquia Teste',
        commissionRate: 10,
        walletId: FRANCHISEE_WALLET_ID,
      });
    }
  });

  it('corrects payment split on PAYMENT_CREATED when template diverges', async () => {
    fakeAsaasProvider.updatePaymentSplitCalls.length = 0;

    const subscription = await seedSubscription('sub_split_fix_001');
    const asaasSubscriptionId = subscription.asaasSubscriptionId;
    const paymentId = 'pay_split_fix_001';

    await postWebhook(
      {
        id: 'evt_split_fix_created',
        event: 'PAYMENT_CREATED',
        payment: {
          id: paymentId,
          subscription: asaasSubscriptionId,
          billingType: 'PIX',
          value: 99.9,
          dueDate: '2026-08-20',
          split: [
            {
              walletId: 'wal_wrong_wallet',
              percentualValue: 5,
            },
          ],
        },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(fakeAsaasProvider.updatePaymentSplitCalls).toEqual([
      {
        id: paymentId,
        split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
      },
    ]);
  });

  it('reprocessing confirmation does not duplicate commission', async () => {
    const subscription = await seedSubscription('sub_commission_replay_001');
    const asaasSubscriptionId = subscription.asaasSubscriptionId;
    const paymentId = 'pay_commission_replay_001';
    const payload = {
      id: 'evt_commission_replay',
      event: 'PAYMENT_CONFIRMED',
      payment: {
        id: paymentId,
        subscription: asaasSubscriptionId,
        billingType: 'PIX',
        value: 99.9,
        dueDate: '2026-08-20',
        confirmedDate: '2026-08-20',
        split: [
          {
            walletId: FRANCHISEE_WALLET_ID,
            percentualValue: 10,
            totalValue: 9.99,
          },
        ],
      },
    };

    await postWebhook(payload, WEBHOOK_TOKEN).expect(200);
    await postWebhook(
      { ...payload, id: 'evt_commission_replay_2' },
      WEBHOOK_TOKEN,
    ).expect(200);

    const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
    const commissionsForInvoice = [
      ...commissionRepository.commissions.values(),
    ].filter((item) => item.invoiceId === invoice?.id);
    expect(commissionsForInvoice).toHaveLength(1);
  });

  async function seedCheckoutSession(
    asaasCheckoutId: string,
    overrides: {
      intent?: CheckoutIntent;
      catalogItemId?: string | null;
      amountCents?: number;
      replacesSubscriptionId?: string | null;
    } = {},
  ): Promise<CheckoutSession> {
    const session = CheckoutSession.open({
      ownerId: owner.id,
      establishmentId: ESTABLISHMENT_ID,
      cityId: CITY_ID,
      intent: overrides.intent ?? 'BASE_SUBSCRIPTION',
      catalogItemId: overrides.catalogItemId ?? null,
      replacesSubscriptionId: overrides.replacesSubscriptionId ?? null,
      amountCents: overrides.amountCents ?? 9990,
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    session.attachAsaasCheckout({
      asaasCheckoutId,
      checkoutUrl: `https://sandbox.asaas.com/checkoutSession/show/${asaasCheckoutId}`,
    });

    await checkoutSessionRepository.save(session);
    return session;
  }

  /**
   * Envelope PRESUMIDO: montado a partir do exemplo de `CHECKOUT_CREATED` da
   * documentação do Asaas e do objeto de checkout medido em
   * `test/contracts/asaas/checkout-create.json`. Nenhum webhook real de
   * `CHECKOUT_*` foi capturado — confirmar no primeiro pagamento ponta a ponta.
   */
  function checkoutWebhookBody(
    eventId: string,
    event: string,
    checkout: Record<string, unknown>,
  ): Record<string, unknown> {
    return {
      id: eventId,
      event,
      dateCreated: '2026-08-14 18:07:47',
      account: { id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7', ownerId: null },
      checkout: {
        link: null,
        minutesToExpire: 60,
        billingTypes: ['CREDIT_CARD'],
        chargeTypes: ['RECURRENT'],
        callback: {
          cancelUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/cancelado',
          successUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/sucesso',
          expiredUrl: 'https://curitiba.exemplo.com.br/assinaturas/checkout/expirado',
        },
        items: [
          { name: 'Mensalidade', description: 'Plano base', quantity: 1, value: 99.9 },
        ],
        subscription: { cycle: 'MONTHLY', nextDueDate: '2026-09-15T03:00:00Z', endDate: null },
        installment: null,
        split: [
          {
            walletId: FRANCHISEE_WALLET_ID,
            fixedValue: null,
            percentualValue: 10,
            totalFixedValue: null,
          },
        ],
        customer: 'cus_owner',
        customerData: null,
        ...checkout,
      },
    };
  }

  function ledgerStatusOf(asaasEventId: string): string | undefined {
    return [...webhookEventRepository.events.values()].find(
      (event) => event.asaasEventId === asaasEventId,
    )?.status;
  }

  async function statusOfCheckoutSession(
    sessionId: string,
  ): Promise<CheckoutSessionStatus | undefined> {
    const session = await checkoutSessionRepository.findById(sessionId);
    return session?.status;
  }

  it('CHECKOUT_PAID marks the checkout session as PAID', async () => {
    const asaasCheckoutId = 'c31865d6-3b16-4287-b029-557f15c75b9f';
    const session = await seedCheckoutSession(asaasCheckoutId);

    await postWebhook(
      checkoutWebhookBody('evt_checkout_paid_001', 'CHECKOUT_PAID', {
        id: asaasCheckoutId,
        status: 'PAID',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await statusOfCheckoutSession(session.id)).toBe('PAID');
    expect(ledgerStatusOf('evt_checkout_paid_001')).toBe('PROCESSED');
    // Trilha de auditoria: o pagador só vira cliente Asaas na página hospedada.
    expect(session.asaasCustomerId).toBe('cus_owner');
  });

  it('CHECKOUT_PAID redelivered produces a single effect', async () => {
    const asaasCheckoutId = '0f2a4b6c-8d0e-4f12-9a34-56b78c9d0e1f';
    const session = await seedCheckoutSession(asaasCheckoutId);

    const body = checkoutWebhookBody('evt_checkout_paid_replay', 'CHECKOUT_PAID', {
      id: asaasCheckoutId,
      status: 'PAID',
    });

    // Mesmo `id` de evento: barrado pelo ledger `webhook_events`.
    await postWebhook(body, WEBHOOK_TOKEN).expect(200);
    await postWebhook(body, WEBHOOK_TOKEN).expect(200);

    expect(
      [...webhookEventRepository.events.values()].filter(
        (event) => event.asaasEventId === 'evt_checkout_paid_replay',
      ),
    ).toHaveLength(1);

    // Id de evento novo para o mesmo checkout: o ledger não protege, a transição
    // idempotente da entidade protege.
    await postWebhook(
      { ...body, id: 'evt_checkout_paid_replay_2' },
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await statusOfCheckoutSession(session.id)).toBe('PAID');
    expect(session.fulfilledAt).toBeNull();
    expect(ledgerStatusOf('evt_checkout_paid_replay_2')).toBe('PROCESSED');
  });

  it('CHECKOUT_CANCELED moves the session to CANCELED', async () => {
    const asaasCheckoutId = '1a2b3c4d-5e6f-4708-8912-a3b4c5d6e7f8';
    const session = await seedCheckoutSession(asaasCheckoutId);

    await postWebhook(
      checkoutWebhookBody('evt_checkout_canceled_001', 'CHECKOUT_CANCELED', {
        id: asaasCheckoutId,
        status: 'CANCELED',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await statusOfCheckoutSession(session.id)).toBe('CANCELED');
    expect(session.isTerminal()).toBe(true);
  });

  it('CHECKOUT_EXPIRED moves the session to EXPIRED', async () => {
    const asaasCheckoutId = '9f8e7d6c-5b4a-4392-8180-7f6e5d4c3b2a';
    const session = await seedCheckoutSession(asaasCheckoutId);

    await postWebhook(
      checkoutWebhookBody('evt_checkout_expired_001', 'CHECKOUT_EXPIRED', {
        id: asaasCheckoutId,
        status: 'EXPIRED',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await statusOfCheckoutSession(session.id)).toBe('EXPIRED');
    expect(session.isTerminal()).toBe(true);
  });

  it('ignores an unknown checkout id without failing the job', async () => {
    const knownCheckoutId = 'd4c3b2a1-0f9e-4d8c-8b7a-695847362514';
    const session = await seedCheckoutSession(knownCheckoutId);

    await postWebhook(
      checkoutWebhookBody('evt_checkout_unknown_001', 'CHECKOUT_PAID', {
        id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        status: 'PAID',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(ledgerStatusOf('evt_checkout_unknown_001')).toBe('PROCESSED');
    expect(await statusOfCheckoutSession(session.id)).toBe('PENDING');
  });

  /**
   * Envelopes MEDIDOS: forma copiada de
   * `test/contracts/asaas/checkout-webhook-envelopes.json`, capturado de um
   * pagamento de ponta a ponta no sandbox em 14/08/2026. `externalReference`
   * chega `null` de propósito — não propaga para assinatura nem cobrança.
   */
  function subscriptionWebhookBody(
    eventId: string,
    subscription: Record<string, unknown>,
  ): Record<string, unknown> {
    return {
      id: eventId,
      event: 'SUBSCRIPTION_CREATED',
      dateCreated: '2026-08-13 23:28:01',
      account: { id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7', ownerId: null },
      subscription: {
        object: 'subscription',
        customer: 'cus_000008693695',
        value: 99.9,
        nextDueDate: '2026-10-15',
        cycle: 'MONTHLY',
        billingType: 'CREDIT_CARD',
        status: 'ACTIVE',
        externalReference: null,
        creditCard: {
          creditCardNumber: '4444',
          creditCardBrand: 'MASTERCARD',
          creditCardToken: 'f4c2e8a0-8f4f-4a1f-9c6e-1f0c9a4b7d21',
        },
        ...subscription,
      },
    };
  }

  function paymentCreatedBody(
    eventId: string,
    payment: Record<string, unknown>,
  ): Record<string, unknown> {
    return {
      id: eventId,
      event: 'PAYMENT_CREATED',
      dateCreated: '2026-08-13 23:28:02',
      account: { id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7', ownerId: null },
      payment: {
        object: 'payment',
        customer: 'cus_000008693695',
        billingType: 'CREDIT_CARD',
        value: 99.9,
        status: 'PENDING',
        dueDate: '2026-09-15',
        externalReference: null,
        invoiceUrl: 'https://sandbox.asaas.com/i/pmleucuf86ogm7c1',
        ...payment,
      },
    };
  }

  async function subscriptionsWithAsaasId(
    asaasSubscriptionId: string,
  ): Promise<Subscription[]> {
    const subscriptions =
      await subscriptionRepository.findByEstablishmentId(ESTABLISHMENT_ID);

    return subscriptions.filter(
      (item) => item.asaasSubscriptionId === asaasSubscriptionId,
    );
  }

  /** Reexecuta o mesmo job do ledger, como faz o retry do BullMQ. */
  async function retryWebhookEvent(asaasEventId: string): Promise<void> {
    const record = [...webhookEventRepository.events.values()].find(
      (event) => event.asaasEventId === asaasEventId,
    );

    await app
      .get(ProcessAsaasEventUseCase)
      .execute({ webhookEventId: record!.id });
  }

  function paymentConfirmedBody(
    eventId: string,
    payment: Record<string, unknown>,
  ): Record<string, unknown> {
    return {
      id: eventId,
      event: 'PAYMENT_CONFIRMED',
      dateCreated: '2026-08-13 23:28:03',
      account: { id: '47ed0d25-f9fb-4b35-b23a-d8895caf92b7', ownerId: null },
      payment: {
        object: 'payment',
        customer: 'cus_000008693695',
        billingType: 'CREDIT_CARD',
        value: 99.9,
        status: 'CONFIRMED',
        dueDate: '2026-09-15',
        confirmedDate: '2026-09-15',
        externalReference: null,
        invoiceUrl: 'https://sandbox.asaas.com/i/pmleucuf86ogm7c1',
        ...payment,
      },
    };
  }

  function clearSplitProviderCalls(): void {
    fakeAsaasProvider.updateSubscriptionSplitCalls.length = 0;
    fakeAsaasProvider.updatePaymentSplitCalls.length = 0;
  }

  describe('checkout hosted split reconciliation', () => {
    it('MODULE checkout applies subscription split template on SUBSCRIPTION_CREATED', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
      const asaasSubscriptionId = 'sub_module_split';
      await seedCheckoutSession(asaasCheckoutId, {
        intent: 'MODULE',
        catalogItemId: MODULE_CATALOG_ITEM_ID,
        amountCents: 4990,
      });

      await postWebhook(
        subscriptionWebhookBody('evt_module_split_subscription', {
          id: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
          value: 49.9,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toEqual([
        {
          id: asaasSubscriptionId,
          split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
        },
      ]);
    });

    it('BASE_SUBSCRIPTION checkout applies subscription split template', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'b2c3d4e5-f6a7-4890-b123-456789abcdef0';
      const asaasSubscriptionId = 'sub_base_split';
      await seedCheckoutSession(asaasCheckoutId);

      await postWebhook(
        subscriptionWebhookBody('evt_base_split_subscription', {
          id: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toEqual([
        {
          id: asaasSubscriptionId,
          split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
        },
      ]);
    });

    it('measured order applies subscription and payment split after retry', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'c3d4e5f6-a7b8-4901-c234-56789abcdef1';
      const asaasSubscriptionId = 'sub_race_split';
      const paymentId = 'pay_race_split';
      await seedCheckoutSession(asaasCheckoutId);

      await postWebhook(
        paymentCreatedBody('evt_race_split_payment', {
          id: paymentId,
          subscription: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
          split: null,
        }),
        WEBHOOK_TOKEN,
      ).expect(500);

      await postWebhook(
        subscriptionWebhookBody('evt_race_split_subscription', {
          id: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toEqual([
        {
          id: asaasSubscriptionId,
          split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
        },
      ]);

      await retryWebhookEvent('evt_race_split_payment');

      expect(fakeAsaasProvider.updatePaymentSplitCalls).toEqual([
        {
          id: paymentId,
          split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
        },
      ]);
    });

    it('registers commission from template when payment.split is null on confirmation', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'd4e5f6a7-b8c9-4012-d345-6789abcdef12';
      const asaasSubscriptionId = 'sub_commission_fallback';
      const paymentId = 'pay_commission_fallback';
      await seedCheckoutSession(asaasCheckoutId);

      await postWebhook(
        subscriptionWebhookBody('evt_commission_fallback_sub', {
          id: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      await postWebhook(
        paymentCreatedBody('evt_commission_fallback_created', {
          id: paymentId,
          subscription: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
          split: null,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      await postWebhook(
        paymentConfirmedBody('evt_commission_fallback_confirmed', {
          id: paymentId,
          subscription: asaasSubscriptionId,
          split: null,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
      const commission = await commissionRepository.findByInvoiceId(invoice!.id);
      expect(commission?.rate).toBe(10);
      expect(commission?.baseAmount.toDecimalBrl()).toBe(99.9);
      expect(commission?.amount.toDecimalBrl()).toBe(9.99);
      expect(commission?.status).toBe('PENDING');
    });

    it('redelivered SUBSCRIPTION_CREATED keeps a single subscription split call', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'e5f6a7b8-c9d0-4123-e456-789abcdef013';
      const asaasSubscriptionId = 'sub_replay_split';
      const body = subscriptionWebhookBody('evt_replay_split_subscription', {
        id: asaasSubscriptionId,
        checkoutSession: asaasCheckoutId,
      });
      await seedCheckoutSession(asaasCheckoutId);

      await postWebhook(body, WEBHOOK_TOKEN).expect(200);
      await postWebhook(
        { ...body, id: 'evt_replay_split_subscription_2' },
        WEBHOOK_TOKEN,
      ).expect(200);

      expect(await subscriptionsWithAsaasId(asaasSubscriptionId)).toHaveLength(1);
      expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toHaveLength(1);
    });

    it('checkout without franchisee wallet skips split and commission', async () => {
      clearSplitProviderCalls();
      const asaasCheckoutId = 'f6a7b8c9-d0e1-4234-f567-89abcdef0123';
      const asaasSubscriptionId = 'sub_no_wallet';
      const paymentId = 'pay_no_wallet';
      franchiseeRepository.setActiveByCity(null);

      try {
        await seedCheckoutSession(asaasCheckoutId);

        await postWebhook(
          subscriptionWebhookBody('evt_no_wallet_subscription', {
            id: asaasSubscriptionId,
            checkoutSession: asaasCheckoutId,
          }),
          WEBHOOK_TOKEN,
        ).expect(200);

        await postWebhook(
          paymentCreatedBody('evt_no_wallet_payment', {
            id: paymentId,
            subscription: asaasSubscriptionId,
            checkoutSession: asaasCheckoutId,
            split: null,
          }),
          WEBHOOK_TOKEN,
        ).expect(200);

        await postWebhook(
          paymentConfirmedBody('evt_no_wallet_confirmed', {
            id: paymentId,
            subscription: asaasSubscriptionId,
            split: null,
          }),
          WEBHOOK_TOKEN,
        ).expect(200);

        expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toHaveLength(0);
        expect(fakeAsaasProvider.updatePaymentSplitCalls).toHaveLength(0);

        const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
        expect(await commissionRepository.findByInvoiceId(invoice!.id)).toBeNull();
      } finally {
        franchiseeRepository.setActiveByCity({
          franchiseeId: FRANCHISEE_ID,
          franchiseeName: 'Franquia Teste',
          commissionRate: 10,
          walletId: FRANCHISEE_WALLET_ID,
        });
      }
    });

    it('PAYMENT_METHOD_CHANGE checkout applies subscription split template', async () => {
      clearSplitProviderCalls();
      const replaced = Subscription.createBaseFromCheckout({
        establishmentId: ESTABLISHMENT_ID,
        billingType: 'PIX',
        contractedPriceCents: 9990,
        asaasSubscriptionId: 'sub_replaced_for_pmc',
        nextDueDate: new Date('2026-09-15T00:00:00.000Z'),
      });
      await subscriptionRepository.save(replaced);

      const asaasCheckoutId = 'a7b8c9d0-e1f2-4345-a678-9abcdef01234';
      const asaasSubscriptionId = 'sub_pmc_split';
      await seedCheckoutSession(asaasCheckoutId, {
        intent: 'PAYMENT_METHOD_CHANGE',
        replacesSubscriptionId: replaced.id,
      });

      await postWebhook(
        subscriptionWebhookBody('evt_pmc_split_subscription', {
          id: asaasSubscriptionId,
          checkoutSession: asaasCheckoutId,
        }),
        WEBHOOK_TOKEN,
      ).expect(200);

      expect(fakeAsaasProvider.updateSubscriptionSplitCalls).toEqual([
        {
          id: asaasSubscriptionId,
          split: [{ walletId: FRANCHISEE_WALLET_ID, percentualValue: 10 }],
        },
      ]);
    });
  });

  /**
   * Ordem MEDIDA no sandbox: `PAYMENT_CREATED` foi entregue 6s antes de
   * `SUBSCRIPTION_CREATED`, apesar de `sendType=SEQUENTIALLY`. É o caminho
   * normal, não a exceção.
   */
  it('measured order — payment first converges after retry, keeping invoice and commission', async () => {
    const asaasCheckoutId = '7c1f0f2a-3b4c-4d5e-8f60-112233445566';
    const asaasSubscriptionId = 'sub_race_measured';
    const paymentId = 'pay_race_measured';
    const session = await seedCheckoutSession(asaasCheckoutId);

    // A cobrança chega antes: a assinatura ainda não existe aqui, mas a sessão
    // está aberta — o evento precisa voltar para a fila.
    await postWebhook(
      paymentCreatedBody('evt_race_payment', {
        id: paymentId,
        subscription: asaasSubscriptionId,
        checkoutSession: asaasCheckoutId,
      }),
      WEBHOOK_TOKEN,
    ).expect(500);

    expect(ledgerStatusOf('evt_race_payment')).toBe('FAILED');
    expect(await invoiceRepository.findByAsaasPaymentId(paymentId)).toBeNull();

    await postWebhook(
      subscriptionWebhookBody('evt_race_subscription', {
        id: asaasSubscriptionId,
        checkoutSession: asaasCheckoutId,
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    const subscription =
      await subscriptionRepository.findByAsaasSubscriptionId(
        asaasSubscriptionId,
      );
    expect(subscription?.kind).toBe('BASE');
    expect(subscription?.billingType).toBe('CREDIT_CARD');
    // Bandeira e final vêm do webhook — corrige a premissa original da task.
    expect(subscription?.cardBrand).toBe('MASTERCARD');
    expect(subscription?.cardLast4).toBe('4444');
    // O Asaas devolve o ciclo seguinte, não o eco do que enviamos.
    expect(subscription?.nextDueDate?.toISOString().slice(0, 10)).toBe(
      '2026-10-15',
    );
    expect(await statusOfCheckoutSession(session.id)).toBe('FULFILLED');
    expect(session.asaasSubscriptionId).toBe(asaasSubscriptionId);
    expect(session.fulfilledAt).not.toBeNull();

    await retryWebhookEvent('evt_race_payment');

    expect(ledgerStatusOf('evt_race_payment')).toBe('PROCESSED');
    const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
    expect(invoice?.subscriptionId).toBe(subscription?.id);
    expect(invoice?.amount.toDecimalBrl()).toBe(99.9);
  });

  it('reverse order — subscription before CHECKOUT_PAID produces a single subscription', async () => {
    const asaasCheckoutId = '8d2e1a3b-4c5d-4e6f-8071-223344556677';
    const asaasSubscriptionId = 'sub_race_reverse';
    const session = await seedCheckoutSession(asaasCheckoutId);

    await postWebhook(
      subscriptionWebhookBody('evt_reverse_subscription', {
        id: asaasSubscriptionId,
        checkoutSession: asaasCheckoutId,
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    // A sessão vai de PENDING direto para FULFILLED: esperar o salto por PAID
    // deixaria o cliente pago e sem provisionamento.
    expect(await statusOfCheckoutSession(session.id)).toBe('FULFILLED');

    await postWebhook(
      checkoutWebhookBody('evt_reverse_paid', 'CHECKOUT_PAID', {
        id: asaasCheckoutId,
        status: 'PAID',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await statusOfCheckoutSession(session.id)).toBe('FULFILLED');
    expect(await subscriptionsWithAsaasId(asaasSubscriptionId)).toHaveLength(1);
  });

  it('redelivered SUBSCRIPTION_CREATED does not duplicate the subscription', async () => {
    const asaasCheckoutId = '9e3f2b4c-5d6e-4f70-8182-334455667788';
    const asaasSubscriptionId = 'sub_race_replay';
    const body = subscriptionWebhookBody('evt_replay_subscription', {
      id: asaasSubscriptionId,
      checkoutSession: asaasCheckoutId,
    });
    await seedCheckoutSession(asaasCheckoutId);

    await postWebhook(body, WEBHOOK_TOKEN).expect(200);
    // Id de evento novo para o mesmo objeto: o ledger não protege, a busca por
    // `asaas_subscription_id` e a transição da sessão protegem.
    await postWebhook(
      { ...body, id: 'evt_replay_subscription_2' },
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(await subscriptionsWithAsaasId(asaasSubscriptionId)).toHaveLength(1);
    expect(ledgerStatusOf('evt_replay_subscription_2')).toBe('PROCESSED');
  });

  it('a late SUBSCRIPTION_CREATED never reprocesses a legacy subscription', async () => {
    const asaasSubscriptionId = 'sub_legacy_flow';
    const legacy = Subscription.createBaseFromCheckout({
      establishmentId: ESTABLISHMENT_ID,
      billingType: 'PIX',
      contractedPriceCents: 9990,
      asaasSubscriptionId,
      nextDueDate: new Date('2026-09-20T00:00:00.000Z'),
    });
    await subscriptionRepository.save(legacy);

    await postWebhook(
      subscriptionWebhookBody('evt_legacy_subscription', {
        id: asaasSubscriptionId,
        checkoutSession: null,
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(ledgerStatusOf('evt_legacy_subscription')).toBe('PROCESSED');
    expect(await subscriptionsWithAsaasId(asaasSubscriptionId)).toHaveLength(1);
    const untouched =
      await subscriptionRepository.findByAsaasSubscriptionId(
        asaasSubscriptionId,
      );
    expect(untouched?.billingType).toBe('PIX');
    expect(untouched?.cardBrand).toBeNull();
  });

  /** Avulso não gera assinatura: a compra local nasce do `PAYMENT_CREATED`. */
  it('one-off service — PAYMENT_CREATED creates the purchase and the invoice', async () => {
    const asaasCheckoutId = 'af405c5d-6e7f-4081-9293-445566778899';
    const paymentId = 'pay_service_checkout';
    const session = await seedCheckoutSession(asaasCheckoutId, {
      intent: 'SERVICE',
      catalogItemId: SERVICE_CATALOG_ITEM_ID,
      amountCents: 4990,
    });

    await postWebhook(
      paymentCreatedBody('evt_service_checkout', {
        id: paymentId,
        billingType: 'PIX',
        value: 49.9,
        checkoutSession: asaasCheckoutId,
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    const purchase =
      await servicePurchaseRepository.findByAsaasPaymentId(paymentId);
    expect(purchase?.status).toBe('PENDING_PAYMENT');
    expect(purchase?.catalogItemId).toBe(SERVICE_CATALOG_ITEM_ID);
    expect(purchase?.price.toDecimalBrl()).toBe(49.9);
    expect(await statusOfCheckoutSession(session.id)).toBe('FULFILLED');
    expect(session.asaasPaymentId).toBe(paymentId);

    const invoice = await invoiceRepository.findByAsaasPaymentId(paymentId);
    expect(invoice?.servicePurchaseId).toBe(purchase?.id);
  });

  it('a redelivered service payment creates a single purchase', async () => {
    const asaasCheckoutId = 'b0516d6e-7f80-4192-83a4-5566778899aa';
    const paymentId = 'pay_service_replay';
    const body = paymentCreatedBody('evt_service_replay', {
      id: paymentId,
      billingType: 'PIX',
      value: 49.9,
      checkoutSession: asaasCheckoutId,
    });
    await seedCheckoutSession(asaasCheckoutId, {
      intent: 'SERVICE',
      catalogItemId: SERVICE_CATALOG_ITEM_ID,
      amountCents: 4990,
    });

    await postWebhook(body, WEBHOOK_TOKEN).expect(200);
    const afterFirst = await servicePurchaseRepository.findByEstablishmentId(
      ESTABLISHMENT_ID,
    );

    await postWebhook(
      { ...body, id: 'evt_service_replay_2' },
      WEBHOOK_TOKEN,
    ).expect(200);

    const afterSecond = await servicePurchaseRepository.findByEstablishmentId(
      ESTABLISHMENT_ID,
    );
    expect(afterSecond).toHaveLength(afterFirst.length);
    expect(
      (await servicePurchaseRepository.findByAsaasPaymentId(paymentId))?.status,
    ).toBe('PENDING_PAYMENT');
  });

  /**
   * Sem sessão em aberto o retry não convergiria: gastaria as 5 tentativas da
   * fila para chegar ao mesmo lugar.
   */
  it('keeps the silent return for a payment with no open checkout session', async () => {
    const paymentId = 'pay_sem_sessao';

    await postWebhook(
      paymentCreatedBody('evt_sem_sessao', {
        id: paymentId,
        subscription: 'sub_desconhecida',
      }),
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(ledgerStatusOf('evt_sem_sessao')).toBe('PROCESSED');
    expect(await invoiceRepository.findByAsaasPaymentId(paymentId)).toBeNull();
  });

  it('accepts SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK and only logs it', async () => {
    await postWebhook(
      {
        id: 'evt_split_divergence_001',
        event: 'SUBSCRIPTION_SPLIT_DIVERGENCE_BLOCK',
        dateCreated: '2026-08-14 18:07:47',
        subscription: { id: 'sub_split_divergence' },
      },
      WEBHOOK_TOKEN,
    ).expect(200);

    expect(ledgerStatusOf('evt_split_divergence_001')).toBe('PROCESSED');
  });
});
