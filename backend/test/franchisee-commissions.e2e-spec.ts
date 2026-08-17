import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import type {
  AsaasBillingType,
  AsaasCheckout,
  AsaasPayment,
  AsaasPaymentListItem,
  AsaasSubscription,
  CreateCheckoutInput,
  CreatePaymentInput,
  CreateSubscriptionInput,
  EnsureCustomerInput,
  ListCustomerPaymentsQuery,
  SplitInput,
} from '~/modules/billing/application/gateways/providers/asaas.types';
import { CityPriceRepository } from '~/modules/billing/domain/city-price-repository.port';
import { FranchiseeClientQueryRepository } from '~/modules/billing/domain/franchisee-client-query.port';
import type {
  PaymentAttribution,
} from '~/modules/billing/domain/franchisee-commission-source.port';
import { FranchiseeCommissionSourceRepository } from '~/modules/billing/domain/franchisee-commission-source.port';
import { FranchiseeCommissionQueryService } from '~/modules/billing/application/services/franchisee-commission-query.service';
import type {
  ListFranchiseeClientsQuery,
  PaginatedFranchiseeClientsResult,
} from '~/modules/billing/domain/franchisee-client.types';
import { SubscriptionRepository } from '~/modules/billing/domain/subscription-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import {
  EstablishmentRepository,
  type ListEstablishmentsQuery,
  type ListEstablishmentsResult,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import {
  FRANCHISEE_SCOPE_FORBIDDEN_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
  type ListFranchiseesQuery,
  type ListFranchiseesResult,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const FRANCHISEE_ID = '33333333-3333-4333-8333-333333333333';
const FRANCHISEE_WALLET_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';
const CITY_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CITY_B_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ESTABLISHMENT_A_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ESTABLISHMENT_B_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const CUSTOMER_A_ID = 'cus_000000000001';
const CUSTOMER_B_ID = 'cus_000000000002';
const PAYMENT_PIX_RECEIVED = 'pay_pix_received';
const PAYMENT_CARD_RECEIVED = 'pay_card_received';
const PAYMENT_PENDING = 'pay_pending';
const PAYMENT_CITY_B = 'pay_city_b';

class FakeAsaasProvider extends AsaasProvider {
  paymentsByCustomer = new Map<string, AsaasPaymentListItem[]>();
  listCustomerPaymentsError: Error | null = null;

  async ensureCustomer(
    input: EnsureCustomerInput,
  ): Promise<{ customerId: string }> {
    return { customerId: `cus_${input.externalReference ?? 'anonymous'}` };
  }

  async createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<AsaasSubscription> {
    return {
      id: 'sub_fake',
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      cycle: 'MONTHLY',
      status: 'ACTIVE',
      nextDueDate: input.nextDueDate,
    };
  }

  async updateSubscriptionSplit(_id: string, _split: SplitInput[]): Promise<void> {
    return undefined;
  }

  async cancelSubscription(_id: string): Promise<void> {
    return undefined;
  }

  async createPayment(input: CreatePaymentInput): Promise<AsaasPayment> {
    return {
      id: 'pay_fake',
      customerId: input.customerId,
      billingType: input.billingType,
      valueCents: input.valueCents,
      status: 'PENDING',
      dueDate: input.dueDate,
    };
  }

  async updatePaymentSplit(_id: string, _split: SplitInput[]): Promise<void> {
    return undefined;
  }

  async createCheckout(_input: CreateCheckoutInput): Promise<AsaasCheckout> {
    return {
      id: 'checkout_fake',
      link: 'https://sandbox.asaas.com/checkoutSession/show/fake',
      status: 'ACTIVE',
    };
  }

  async cancelCheckout(_checkoutId: string): Promise<void> {
    return undefined;
  }

  async listCustomerPayments(
    query: ListCustomerPaymentsQuery,
  ): Promise<AsaasPaymentListItem[]> {
    if (this.listCustomerPaymentsError) {
      throw this.listCustomerPaymentsError;
    }

    const payments = this.paymentsByCustomer.get(query.customerId) ?? [];

    return this.filterPayments(payments, query);
  }

  async listPayments(
    query: Omit<ListCustomerPaymentsQuery, 'customerId'>,
  ): Promise<AsaasPaymentListItem[]> {
    if (this.listCustomerPaymentsError) {
      throw this.listCustomerPaymentsError;
    }

    const payments = [...this.paymentsByCustomer.values()].flat();

    return this.filterPayments(payments, query);
  }

  private filterPayments(
    payments: AsaasPaymentListItem[],
    query: Omit<ListCustomerPaymentsQuery, 'customerId'>,
  ): AsaasPaymentListItem[] {
    return payments.filter((payment) => {
      if (query.billingType && payment.billingType !== query.billingType) {
        return false;
      }

      const eventDate =
        payment.paymentDate ??
        payment.confirmedDate ??
        payment.clientPaymentDate;

      if (!eventDate) {
        return false;
      }

      if (query.paymentDateGe && eventDate < query.paymentDateGe) {
        return false;
      }

      if (query.paymentDateLe && eventDate > query.paymentDateLe) {
        return false;
      }

      return true;
    });
  }

  reset(): void {
    this.paymentsByCustomer.clear();
    this.listCustomerPaymentsError = null;
  }
}

class InMemoryFranchiseeCommissionSourceRepository extends FranchiseeCommissionSourceRepository {
  private customersByCity = new Map<string, string[]>();
  private attributions = new Map<string, PaymentAttribution>();
  private subscriptionAttributions = new Map<string, PaymentAttribution>();

  setCustomersByCity(customersByCity: Map<string, string[]>): void {
    this.customersByCity = new Map(customersByCity);
  }

  setAttributions(
    attributions: Map<string, PaymentAttribution>,
    subscriptionAttributions: Map<string, PaymentAttribution> = new Map(),
  ): void {
    this.attributions = new Map(attributions);
    this.subscriptionAttributions = new Map(subscriptionAttributions);
  }

  async listScopedCustomers(cityIds: string[]): Promise<string[]> {
    const customerIds = new Set<string>();

    for (const cityId of cityIds) {
      for (const customerId of this.customersByCity.get(cityId) ?? []) {
        customerIds.add(customerId);
      }
    }

    return [...customerIds];
  }

  async resolveAttribution(
    asaasPaymentIds: string[],
    options?: {
      asaasSubscriptionIdsByPaymentId?: ReadonlyMap<
        string,
        string | null | undefined
      >;
    },
  ): Promise<Map<string, PaymentAttribution>> {
    const result = new Map<string, PaymentAttribution>();

    for (const paymentId of asaasPaymentIds) {
      const direct = this.attributions.get(paymentId);

      if (direct) {
        result.set(paymentId, direct);
        continue;
      }

      const subscriptionId =
        options?.asaasSubscriptionIdsByPaymentId?.get(paymentId) ?? null;

      if (subscriptionId) {
        const bySubscription =
          this.subscriptionAttributions.get(subscriptionId);

        if (bySubscription) {
          result.set(paymentId, bySubscription);
        }
      }
    }

    return result;
  }
}

class InMemoryCityPriceRepository extends CityPriceRepository {
  async findByCityId(): Promise<null> {
    return null;
  }

  async findByCityIds(): Promise<Map<string, never>> {
    return new Map();
  }

  async save(): Promise<void> {
    return undefined;
  }

  async cityExists(): Promise<boolean> {
    return true;
  }

  async getCityPriceDetail(): Promise<null> {
    return null;
  }

  async listCityPricing() {
    return {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
  }
}

class InMemorySubscriptionRepository extends SubscriptionRepository {
  async findById(): Promise<null> {
    return null;
  }

  async findByAsaasSubscriptionId(): Promise<null> {
    return null;
  }

  async findBaseByEstablishmentIds(): Promise<Map<string, never>> {
    return new Map();
  }

  async findByEstablishmentId() {
    return [];
  }

  async findBillableByCityId() {
    return [];
  }

  async findBaseInGraceWithExpiredGraceEnd() {
    return [];
  }

  async save(): Promise<void> {
    return undefined;
  }
}

class InMemoryFranchiseeClientQueryRepository extends FranchiseeClientQueryRepository {
  constructor(
    private readonly clients: PaginatedFranchiseeClientsResult['data'],
  ) {
    super();
  }

  async listByCities(
    query: ListFranchiseeClientsQuery,
  ): Promise<PaginatedFranchiseeClientsResult> {
    let filtered = [...this.clients];

    if (query.establishmentId) {
      filtered = filtered.filter(
        (client) => client.establishmentId === query.establishmentId,
      );
    }

    const total = filtered.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageRows = filtered.slice(skip, skip + query.limit);

    return buildPaginatedResult(pageRows, total, query.page, query.limit);
  }
}

class InMemoryCityRepository extends CityRepository {
  private readonly store = new Map<string, City>();

  constructor(initial: City[] = []) {
    super();
    for (const city of initial) {
      this.store.set(city.id, city);
    }
  }

  async save(city: City): Promise<City> {
    this.store.set(city.id, city);
    return city;
  }

  async findById(id: string): Promise<City | null> {
    return this.store.get(id) ?? null;
  }

  async existsByNameAndState(): Promise<boolean> {
    return false;
  }

  async existsBySlug(): Promise<boolean> {
    return false;
  }

  async existsByHostname(): Promise<boolean> {
    return false;
  }

  async list(query: ListCitiesQuery): Promise<ListCitiesResult> {
    let items = [...this.store.values()];
    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);
    return { items, total };
  }

  async findByHostname(): Promise<City | null> {
    return null;
  }

  async findActiveBySlug(): Promise<City | null> {
    return null;
  }

  async listActivePublic(): Promise<City[]> {
    return [...this.store.values()].filter((city) => city.isActive);
  }
}

class MutableFranchiseeRepository extends FranchiseeRepository {
  constructor(
    private franchisee: Franchisee,
    private cities: FranchiseeCityDto[],
  ) {
    super();
  }

  setFranchisee(franchisee: Franchisee): void {
    this.franchisee = franchisee;
  }

  setCities(cities: FranchiseeCityDto[]): void {
    this.cities = cities;
  }

  async findById(id: string): Promise<Franchisee | null> {
    return id === this.franchisee.id ? this.franchisee : null;
  }

  async findByUserId(userId: string): Promise<Franchisee | null> {
    return userId === this.franchisee.userId ? this.franchisee : null;
  }

  async list(_query: ListFranchiseesQuery): Promise<ListFranchiseesResult> {
    return { items: [], total: 0 };
  }

  async save(): Promise<void> {
    return undefined;
  }

  async existsEmail(): Promise<boolean> {
    return false;
  }

  async hasActiveFranchiseeOnCity(): Promise<boolean> {
    return false;
  }

  async countCities(): Promise<number> {
    return this.cities.length;
  }

  async linkCity(): Promise<void> {
    return undefined;
  }

  async unlinkCity(): Promise<void> {
    return undefined;
  }

  async swapCity(): Promise<void> {
    return undefined;
  }

  async listCitiesByFranchiseeId(
    franchiseeId: string,
  ): Promise<FranchiseeCityDto[]> {
    return franchiseeId === this.franchisee.id ? this.cities : [];
  }

  async findActiveByCity(): Promise<null> {
    return null;
  }

  async listActiveWithoutWallet() {
    return [];
  }

  async existsWalletId(): Promise<boolean> {
    return false;
  }
}

class InMemoryEstablishmentRepository extends EstablishmentRepository {
  constructor(private readonly store: Map<string, Establishment>) {
    super();
  }

  async findById(id: string): Promise<Establishment | null> {
    return this.store.get(id) ?? null;
  }

  async findByIds(ids: string[]): Promise<Map<string, Establishment>> {
    const result = new Map<string, Establishment>();

    for (const id of ids) {
      const establishment = this.store.get(id);
      if (establishment) {
        result.set(id, establishment);
      }
    }

    return result;
  }

  async findByIdForOwner(): Promise<null> {
    return null;
  }

  async save(): Promise<void> {
    return undefined;
  }

  async existsSlugInCity(): Promise<boolean> {
    return false;
  }

  async listSlugsByCity(): Promise<string[]> {
    return [];
  }

  async list(_query: ListEstablishmentsQuery): Promise<ListEstablishmentsResult> {
    return { items: [], total: 0 };
  }

  async listPublicByCity(): Promise<{ items: []; total: 0 }> {
    return { items: [], total: 0 };
  }
}

class InMemoryEstablishmentOwnerRepository extends EstablishmentOwnerRepository {
  constructor(private readonly owner: EstablishmentOwner) {
    super();
  }

  async findById(id: string): Promise<EstablishmentOwner | null> {
    return id === this.owner.id ? this.owner : null;
  }

  async findByUserId(userId: string): Promise<EstablishmentOwner | null> {
    return userId === this.owner.userId ? this.owner : null;
  }

  async save(): Promise<void> {
    return undefined;
  }
}

function paymentFixture(input: {
  id: string;
  customerId: string;
  value: number;
  billingType: AsaasBillingType;
  status: AsaasPaymentListItem['status'];
  paymentDate: string | null;
  commissionAmount: number;
  rate?: number;
}): AsaasPaymentListItem {
  return {
    id: input.id,
    customerId: input.customerId,
    subscriptionId: null,
    checkoutSessionId: null,
    value: input.value,
    billingType: input.billingType,
    status: input.status,
    paymentDate: input.paymentDate,
    confirmedDate: input.paymentDate,
    clientPaymentDate: input.paymentDate,
    split: input.paymentDate
      ? [
          {
            walletId: FRANCHISEE_WALLET_ID,
            percentualValue: input.rate ?? 10,
            totalValue: input.commissionAmount,
          },
        ]
      : [],
  };
}

describe('Franchisee commissions (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let fakeAsaasProvider: FakeAsaasProvider;
  let commissionSourceRepository: InMemoryFranchiseeCommissionSourceRepository;
  let franchiseeRepository: MutableFranchiseeRepository;

  const owner = EstablishmentOwner.createNew({
    userId: '55555555-5555-4555-8555-555555555555',
    name: 'Owner A',
    phone: '41988887777',
  });

  const establishments = new Map<string, Establishment>([
    [
      ESTABLISHMENT_A_ID,
      new Establishment({
        id: ESTABLISHMENT_A_ID,
        ownerId: owner.id,
        cityId: CITY_A_ID,
        name: 'Loja Curitiba',
        slug: 'loja-curitiba',
        isComplete: true,
        isActive: true,
        createdAt: new Date(),
      }),
    ],
    [
      ESTABLISHMENT_B_ID,
      new Establishment({
        id: ESTABLISHMENT_B_ID,
        ownerId: owner.id,
        cityId: CITY_B_ID,
        name: 'Loja Londrina',
        slug: 'loja-londrina',
        isComplete: true,
        isActive: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    ],
  ]);

  const defaultFranchisee = new Franchisee({
    id: FRANCHISEE_ID,
    userId: FRANCHISEE_USER_ID,
    name: 'Franqueado A',
    phone: '41999998888',
    commissionRate: 10,
    isActive: true,
    asaasWalletId: FRANCHISEE_WALLET_ID,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  });

  const defaultCities: FranchiseeCityDto[] = [
    {
      cityId: CITY_A_ID,
      name: 'Curitiba',
      stateCode: 'PR',
      slug: 'curitiba-pr',
      isActive: true,
    },
  ];

  beforeAll(async () => {
    fakeAsaasProvider = new FakeAsaasProvider();
    commissionSourceRepository =
      new InMemoryFranchiseeCommissionSourceRepository();
    franchiseeRepository = new MutableFranchiseeRepository(
      defaultFranchisee,
      defaultCities,
    );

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
        findByEmail: vi.fn(async () => null),
        findById: vi.fn(async (id: string) =>
          id === FRANCHISEE_USER_ID
            ? new User({
                id: FRANCHISEE_USER_ID,
                email: FRANCHISEE_EMAIL,
                passwordHash: 'hash',
                role: 'FRANCHISEE',
                mustChangePassword: false,
              })
            : null,
        ),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(CityRepository)
      .useValue(
        new InMemoryCityRepository([
          new City({
            id: CITY_A_ID,
            name: 'Curitiba',
            stateCode: 'PR',
            slug: 'curitiba-pr',
            country: 'Brasil',
            isActive: true,
          }),
          new City({
            id: CITY_B_ID,
            name: 'Londrina',
            stateCode: 'PR',
            slug: 'londrina-pr',
            country: 'Brasil',
            isActive: true,
          }),
        ]),
      )
      .overrideProvider(FranchiseeRepository)
      .useValue(franchiseeRepository)
      .overrideProvider(EstablishmentRepository)
      .useValue(new InMemoryEstablishmentRepository(establishments))
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue(new InMemoryEstablishmentOwnerRepository(owner))
      .overrideProvider(CityPriceRepository)
      .useValue(new InMemoryCityPriceRepository())
      .overrideProvider(SubscriptionRepository)
      .useValue(new InMemorySubscriptionRepository())
      .overrideProvider(FranchiseeCommissionSourceRepository)
      .useValue(commissionSourceRepository)
      .overrideProvider(AsaasProvider)
      .useValue(fakeAsaasProvider)
      .overrideProvider(FranchiseeClientQueryRepository)
      .useValue(
        new InMemoryFranchiseeClientQueryRepository([
          {
            establishmentId: ESTABLISHMENT_A_ID,
            establishmentName: 'Loja Curitiba',
            ownerName: 'Owner A',
            ownerPhone: '41988887777',
            billingStatus: 'TRIAL',
            contractedModules: [
              {
                subscriptionId: '66666666-6666-4666-8666-666666666666',
                catalogItemId: '77777777-7777-4777-8777-777777777777',
                name: 'Módulo Destaque',
              },
            ],
          },
        ]),
      )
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
        recordFailure: vi.fn().mockResolvedValue(undefined),
        clearFailures: vi.fn().mockResolvedValue(undefined),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: (): boolean => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterEach(() => {
    fakeAsaasProvider.reset();
    franchiseeRepository.setFranchisee(defaultFranchisee);
    franchiseeRepository.setCities(defaultCities);
    commissionSourceRepository.setCustomersByCity(new Map());
    commissionSourceRepository.setAttributions(new Map());
    app.get(FranchiseeCommissionQueryService).clearCache();
  });

  afterAll(async () => {
    await app.close();
  });

  function franchiseeToken(): string {
    return jwtService.sign({
      sub: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      role: 'FRANCHISEE',
    });
  }

  function seedSingleCityScenario(): void {
    fakeAsaasProvider.paymentsByCustomer.set(CUSTOMER_A_ID, [
      paymentFixture({
        id: PAYMENT_PIX_RECEIVED,
        customerId: CUSTOMER_A_ID,
        value: 100,
        billingType: 'PIX',
        status: 'RECEIVED',
        paymentDate: '2026-01-15',
        commissionAmount: 10,
      }),
      paymentFixture({
        id: PAYMENT_CARD_RECEIVED,
        customerId: CUSTOMER_A_ID,
        value: 50,
        billingType: 'CREDIT_CARD',
        status: 'CONFIRMED',
        paymentDate: '2026-01-20',
        commissionAmount: 5,
      }),
      paymentFixture({
        id: PAYMENT_PENDING,
        customerId: CUSTOMER_A_ID,
        value: 80,
        billingType: 'PIX',
        status: 'PENDING',
        paymentDate: null,
        commissionAmount: 8,
      }),
    ]);

    commissionSourceRepository.setCustomersByCity(
      new Map([[CITY_A_ID, [CUSTOMER_A_ID]]]),
    );
    commissionSourceRepository.setAttributions(
      new Map([
        [
          PAYMENT_PIX_RECEIVED,
          {
            establishmentId: ESTABLISHMENT_A_ID,
            establishmentName: 'Loja Curitiba',
            cityId: CITY_A_ID,
          },
        ],
        [
          PAYMENT_CARD_RECEIVED,
          {
            establishmentId: ESTABLISHMENT_A_ID,
            establishmentName: 'Loja Curitiba',
            cityId: CITY_A_ID,
          },
        ],
      ]),
    );
  }

  it('scenario 1 — lists received payments with split commission and aligned summary', async () => {
    seedSingleCityScenario();

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
      .expect(200);

    expect(listResponse.body.data).toHaveLength(2);
    expect(listResponse.body.data[0]).toMatchObject({
      id: PAYMENT_CARD_RECEIVED,
      establishmentName: 'Loja Curitiba',
      commissionAmount: 5,
      status: 'CONFIRMED',
    });
    expect(listResponse.body.data[1]).toMatchObject({
      id: PAYMENT_PIX_RECEIVED,
      commissionAmount: 10,
      status: 'SETTLED',
    });

    const summaryResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions/summary')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
      .expect(200);

    expect(summaryResponse.body).toEqual({
      commissionedRevenue: 15,
      receivedRevenue: 10,
      confirmedRevenue: 5,
      payingClientsCount: 1,
    });
  });

  it('scenario 2 — excludes pending payments without paymentDate', async () => {
    seedSingleCityScenario();

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
      .expect(200);

    expect(response.body.data.map((row: { id: string }) => row.id)).not.toContain(
      PAYMENT_PENDING,
    );
  });

  it('scenario 3 — aggregates commissions across two franchisee cities', async () => {
    franchiseeRepository.setCities([
      ...defaultCities,
      {
        cityId: CITY_B_ID,
        name: 'Londrina',
        stateCode: 'PR',
        slug: 'londrina-pr',
        isActive: true,
      },
    ]);

    fakeAsaasProvider.paymentsByCustomer.set(CUSTOMER_A_ID, [
      paymentFixture({
        id: PAYMENT_PIX_RECEIVED,
        customerId: CUSTOMER_A_ID,
        value: 100,
        billingType: 'PIX',
        status: 'RECEIVED',
        paymentDate: '2026-01-15',
        commissionAmount: 10,
      }),
    ]);
    fakeAsaasProvider.paymentsByCustomer.set(CUSTOMER_B_ID, [
      paymentFixture({
        id: PAYMENT_CITY_B,
        customerId: CUSTOMER_B_ID,
        value: 200,
        billingType: 'PIX',
        status: 'RECEIVED',
        paymentDate: '2026-01-18',
        commissionAmount: 20,
      }),
    ]);

    commissionSourceRepository.setCustomersByCity(
      new Map([
        [CITY_A_ID, [CUSTOMER_A_ID]],
        [CITY_B_ID, [CUSTOMER_B_ID]],
      ]),
    );
    commissionSourceRepository.setAttributions(
      new Map([
        [
          PAYMENT_PIX_RECEIVED,
          {
            establishmentId: ESTABLISHMENT_A_ID,
            establishmentName: 'Loja Curitiba',
            cityId: CITY_A_ID,
          },
        ],
        [
          PAYMENT_CITY_B,
          {
            establishmentId: ESTABLISHMENT_B_ID,
            establishmentName: 'Loja Londrina',
            cityId: CITY_B_ID,
          },
        ],
      ]),
    );

    const summaryResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions/summary')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
      .expect(200);

    expect(summaryResponse.body).toEqual({
      commissionedRevenue: 30,
      receivedRevenue: 30,
      confirmedRevenue: 0,
      payingClientsCount: 2,
    });
  });

  it('scenario 4 — returns 403 when establishment filter is outside franchisee cities', async () => {
    seedSingleCityScenario();

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ establishmentId: ESTABLISHMENT_B_ID })
      .expect(403);

    expect(response.body.reason).toBe(FRANCHISEE_SCOPE_FORBIDDEN_REASON);
  });

  it('scenario 5 — filters by billingType and date range', async () => {
    seedSingleCityScenario();

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({
        dateFrom: '2026-01-01',
        dateTo: '2026-01-16',
        billingType: 'PIX',
      })
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: PAYMENT_PIX_RECEIVED,
      billingType: 'PIX',
      commissionAmount: 10,
    });
  });

  it('scenario 6 — returns 5xx when Asaas is unavailable', async () => {
    seedSingleCityScenario();
    fakeAsaasProvider.listCustomerPaymentsError = new Error('Asaas unavailable');

    await request(app.getHttpServer())
      .get('/api/v1/franchisee/commissions')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
      .expect(500);
  });

  it('scenario 7 — returns empty list and zero summary when franchisee has no wallet', async () => {
    seedSingleCityScenario();
    franchiseeRepository.setFranchisee(
      new Franchisee({
        id: FRANCHISEE_ID,
        userId: FRANCHISEE_USER_ID,
        name: 'Franqueado A',
        phone: '41999998888',
        commissionRate: 10,
        isActive: true,
        asaasWalletId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      }),
    );

    const [listResponse, summaryResponse] = await Promise.all([
      request(app.getHttpServer())
        .get('/api/v1/franchisee/commissions')
        .set('Authorization', `Bearer ${franchiseeToken()}`)
        .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
        .expect(200),
      request(app.getHttpServer())
        .get('/api/v1/franchisee/commissions/summary')
        .set('Authorization', `Bearer ${franchiseeToken()}`)
        .query({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })
        .expect(200),
    ]);

    expect(listResponse.body.data).toEqual([]);
    expect(summaryResponse.body).toEqual({
      commissionedRevenue: 0,
      receivedRevenue: 0,
      confirmedRevenue: 0,
      payingClientsCount: 0,
    });
  });

  it('lists read-only clients without card data', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/clients')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      establishmentName: 'Loja Curitiba',
      ownerName: 'Owner A',
      billingStatus: 'TRIAL',
    });
    expect(response.body.data[0]).not.toHaveProperty('cardBrand');
    expect(response.body.data[0]).not.toHaveProperty('cardLast4');
  });

  it('returns 403 when filtering clients by establishment outside franchisee cities', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/clients')
      .set('Authorization', `Bearer ${franchiseeToken()}`)
      .query({ establishmentId: ESTABLISHMENT_B_ID })
      .expect(403);

    expect(response.body.reason).toBe(FRANCHISEE_SCOPE_FORBIDDEN_REASON);
  });
});
