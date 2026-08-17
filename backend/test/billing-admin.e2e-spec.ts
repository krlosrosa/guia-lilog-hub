import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import {
  buildPaginatedResult,
  calculateSkip,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import {
  CATALOG_ITEM_NOT_FOUND_REASON,
  CITY_NOT_FOUND_REASON,
} from '~/modules/billing/domain/billing-reason-codes';
import { CatalogItem } from '~/modules/billing/domain/catalog-item.entity';
import {
  CatalogItemRepository,
  type ListCatalogItemsQuery,
} from '~/modules/billing/domain/catalog-item-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import {
  CityPriceRepository,
  type CityPriceDetailDto,
  type CityPricingListItemDto,
  type ListCityPricingQuery,
} from '~/modules/billing/domain/city-price-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import {
  FranchiseeRepository,
  type ActiveFranchiseeByCityDto,
  type FranchiseeCityDto,
  type FranchiseeWalletPendencyDto,
  type ListFranchiseesQuery,
  type ListFranchiseesResult,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const CITY_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CITY_B_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const UNKNOWN_CITY_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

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

class InMemoryCityPriceRepository extends CityPriceRepository {
  private readonly prices = new Map<string, CityPrice>();

  constructor(private readonly cityRepository: InMemoryCityRepository) {
    super();
  }

  async findByCityId(cityId: string): Promise<CityPrice | null> {
    return this.prices.get(cityId) ?? null;
  }

  async findByCityIds(cityIds: string[]): Promise<Map<string, CityPrice>> {
    const result = new Map<string, CityPrice>();

    for (const cityId of cityIds) {
      const price = this.prices.get(cityId);
      if (price) {
        result.set(cityId, price);
      }
    }

    return result;
  }

  async save(cityPrice: CityPrice): Promise<void> {
    this.prices.set(cityPrice.cityId, cityPrice);
  }

  async cityExists(cityId: string): Promise<boolean> {
    return (await this.cityRepository.findById(cityId)) !== null;
  }

  async getCityPriceDetail(cityId: string): Promise<CityPriceDetailDto | null> {
    const city = await this.cityRepository.findById(cityId);
    if (!city) {
      return null;
    }

    const price = this.prices.get(cityId);

    return {
      cityId: city.id,
      cityName: city.name.toString(),
      stateCode: city.stateCode.toString(),
      slug: city.slug.toString(),
      monthlyPrice: price ? price.monthlyPrice.toDecimalBrl() : null,
      pricingStatus: price ? 'PRICED' : 'AWAITING_PRICING',
      updatedAt: price ? price.updatedAt.toISOString() : null,
    };
  }

  async listCityPricing(
    query: ListCityPricingQuery,
  ): Promise<PaginatedResult<CityPricingListItemDto>> {
    let cities = [...(await this.cityRepository.list({ page: 1, limit: 1000 })).items];

    if (query.search) {
      const term = query.search.toLowerCase();
      cities = cities.filter((city) =>
        city.name.toString().toLowerCase().includes(term),
      );
    }

    if (query.stateCode) {
      const state = query.stateCode.toUpperCase();
      cities = cities.filter(
        (city) => city.stateCode.toString().toUpperCase() === state,
      );
    }

    const total = cities.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = cities.slice(skip, skip + query.limit);

    const data = pageItems.map((city) => {
      const price = this.prices.get(city.id);
      return {
        cityId: city.id,
        cityName: city.name.toString(),
        stateCode: city.stateCode.toString(),
        slug: city.slug.toString(),
        cityIsActive: city.isActive,
        monthlyPrice: price ? price.monthlyPrice.toDecimalBrl() : null,
        pricingStatus: price ? ('PRICED' as const) : ('AWAITING_PRICING' as const),
        updatedAt: price ? price.updatedAt.toISOString() : null,
      };
    });

    return buildPaginatedResult(data, total, query.page, query.limit);
  }
}

class InMemoryCatalogItemRepository extends CatalogItemRepository {
  private readonly store = new Map<string, CatalogItem>();

  async findById(id: string): Promise<CatalogItem | null> {
    return this.store.get(id) ?? null;
  }

  async save(catalogItem: CatalogItem): Promise<void> {
    this.store.set(catalogItem.id, catalogItem);
  }

  async list(
    query: ListCatalogItemsQuery,
  ): Promise<PaginatedResult<CatalogItem>> {
    let items = [...this.store.values()];

    if (query.type) {
      items = items.filter((item) => item.type === query.type);
    }

    if (query.isActive !== undefined) {
      items = items.filter((item) => item.isActive === query.isActive);
    }

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    items = items.slice(skip, skip + query.limit);

    return buildPaginatedResult(items, total, query.page, query.limit);
  }
}

class InMemoryFranchiseeRepository extends FranchiseeRepository {
  private readonly franchisees = new Map<string, Franchisee>();

  constructor(initial: Franchisee[] = []) {
    super();
    for (const franchisee of initial) {
      this.franchisees.set(franchisee.id, franchisee);
    }
  }

  async findById(id: string): Promise<Franchisee | null> {
    return this.franchisees.get(id) ?? null;
  }

  async findByUserId(userId: string): Promise<Franchisee | null> {
    for (const franchisee of this.franchisees.values()) {
      if (franchisee.userId === userId) {
        return franchisee;
      }
    }
    return null;
  }

  async list(_query: ListFranchiseesQuery): Promise<ListFranchiseesResult> {
    return { items: [], total: 0 };
  }

  async save(franchisee: Franchisee): Promise<void> {
    this.franchisees.set(franchisee.id, franchisee);
  }

  async existsEmail(): Promise<boolean> {
    return false;
  }

  async hasActiveFranchiseeOnCity(): Promise<boolean> {
    return false;
  }

  async countCities(): Promise<number> {
    return 0;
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

  async listCitiesByFranchiseeId(): Promise<FranchiseeCityDto[]> {
    return [];
  }

  async findActiveByCity(): Promise<ActiveFranchiseeByCityDto | null> {
    return null;
  }

  async listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]> {
    const items: FranchiseeWalletPendencyDto[] = [];

    for (const franchisee of this.franchisees.values()) {
      if (franchisee.isActive && !franchisee.asaasWalletId) {
        items.push({
          franchiseeId: franchisee.id,
          name: franchisee.name.toString(),
          email: FRANCHISEE_EMAIL,
          phone: franchisee.phone.toString(),
          commissionRate: franchisee.commissionRate.toNumber(),
          cityCount: 1,
        });
      }
    }

    return items;
  }

  async existsWalletId(): Promise<boolean> {
    return false;
  }
}

describe('BillingAdmin (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const seededSuperAdmin = new User({
    id: SUPER_ADMIN_ID,
    email: SUPER_ADMIN_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'SUPER_ADMIN',
    mustChangePassword: false,
  });

  const seededFranchiseeUser = new User({
    id: FRANCHISEE_USER_ID,
    email: FRANCHISEE_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'FRANCHISEE',
    mustChangePassword: false,
  });

  beforeAll(async () => {
    const cityRepository = new InMemoryCityRepository([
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
    ]);

    const cityPriceRepository = new InMemoryCityPriceRepository(cityRepository);
    const catalogItemRepository = new InMemoryCatalogItemRepository();

    const franchisee = Franchisee.createNew({
      userId: FRANCHISEE_USER_ID,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
    });

    const franchiseeRepository = new InMemoryFranchiseeRepository([franchisee]);

    const usersByEmail = new Map([
      [SUPER_ADMIN_EMAIL, seededSuperAdmin],
      [FRANCHISEE_EMAIL, seededFranchiseeUser],
    ]);
    const usersById = new Map([
      [seededSuperAdmin.id, seededSuperAdmin],
      [seededFranchiseeUser.id, seededFranchiseeUser],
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
        findByEmail: vi.fn(async (email: string) =>
          usersByEmail.get(email) ?? null,
        ),
        findById: vi.fn(async (id: string) => usersById.get(id) ?? null),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
      .overrideProvider(CityPriceRepository)
      .useValue(cityPriceRepository)
      .overrideProvider(CatalogItemRepository)
      .useValue(catalogItemRepository)
      .overrideProvider(FranchiseeRepository)
      .useValue(franchiseeRepository)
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

  afterAll(async () => {
    await app.close();
  });

  function tokenFor(user: {
    id: string;
    email: string;
    role: string;
  }): string {
    return jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  it('returns 403 for FRANCHISEE on billing admin routes', async () => {
    const token = tokenFor({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      role: 'FRANCHISEE',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/billing/cities/prices')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('lists cities with awaiting pricing status', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/billing/cities/prices')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          cityId: CITY_A_ID,
          pricingStatus: 'AWAITING_PRICING',
          monthlyPrice: null,
        }),
        expect.objectContaining({
          cityId: CITY_B_ID,
          pricingStatus: 'AWAITING_PRICING',
        }),
      ]),
    );
  });

  it('sets and gets city price', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const putResponse = await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${CITY_A_ID}/price`)
      .set('Authorization', `Bearer ${token}`)
      .send({ monthlyPrice: 99.9 })
      .expect(200);

    expect(putResponse.body.cityPrice).toMatchObject({
      cityId: CITY_A_ID,
      monthlyPrice: 99.9,
      pricingStatus: 'PRICED',
    });

    const getResponse = await request(app.getHttpServer())
      .get(`/api/v1/billing/cities/${CITY_A_ID}/price`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(getResponse.body.cityPrice.pricingStatus).toBe('PRICED');
    expect(getResponse.body.cityPrice.monthlyPrice).toBe(99.9);
  });

  it('returns 404 when setting price for unknown city', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .put(`/api/v1/billing/cities/${UNKNOWN_CITY_ID}/price`)
      .set('Authorization', `Bearer ${token}`)
      .send({ monthlyPrice: 50 })
      .expect(404);

    expect(response.body.reason).toBe(CITY_NOT_FOUND_REASON);
  });

  it('creates, lists, updates and deactivates catalog items', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/billing/catalog')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'MODULE',
        name: 'Destaque na vitrine',
        description: 'Posição premium',
        price: 29.9,
      })
      .expect(201);

    const itemId = createResponse.body.catalogItem.id as string;

    expect(createResponse.body.catalogItem).toMatchObject({
      type: 'MODULE',
      name: 'Destaque na vitrine',
      isActive: true,
      isContractable: true,
    });

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/billing/catalog')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listResponse.body.data).toHaveLength(1);

    const patchResponse = await request(app.getHttpServer())
      .patch(`/api/v1/billing/catalog/${itemId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false })
      .expect(200);

    expect(patchResponse.body.catalogItem).toMatchObject({
      isActive: false,
      isContractable: false,
    });

    const contractableList = await request(app.getHttpServer())
      .get('/api/v1/billing/catalog?isActive=true')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(contractableList.body.data).toHaveLength(0);

    const fullList = await request(app.getHttpServer())
      .get('/api/v1/billing/catalog')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(fullList.body.data).toHaveLength(1);
  });

  it('returns 404 when updating missing catalog item', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/billing/catalog/${UNKNOWN_CITY_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false })
      .expect(404);

    expect(response.body.reason).toBe(CATALOG_ITEM_NOT_FOUND_REASON);
  });

  it('lists active franchisees without wallet', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/billing/pendencies/wallets')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0]).toMatchObject({
      name: 'João Silva',
      email: FRANCHISEE_EMAIL,
      commissionRate: 12.5,
    });
  });
});
