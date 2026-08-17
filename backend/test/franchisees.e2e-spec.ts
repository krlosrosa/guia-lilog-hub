import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { calculateSkip } from '~/common/pagination/pagination';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { INVALID_CREDENTIALS_REASON } from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import {
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
  FRANCHISEE_WALLET_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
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
const WALLET_A_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
const WALLET_B_ID = 'b2c3d4e5-f6a7-4890-b123-456789abcdef';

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

  async findByHostname(hostname: string): Promise<City | null> {
    const normalizedHostname = hostname.trim().toLowerCase();

    for (const city of this.store.values()) {
      if (
        city.isActive &&
        city.hostname?.toString().toLowerCase() === normalizedHostname
      ) {
        return city;
      }
    }

    return null;
  }

  async findActiveBySlug(slug: string): Promise<City | null> {
    const normalizedSlug = slug.trim().toLowerCase();

    for (const city of this.store.values()) {
      if (
        city.isActive &&
        city.slug.toString().toLowerCase() === normalizedSlug
      ) {
        return city;
      }
    }

    return null;
  }

  async listActivePublic(): Promise<City[]> {
    return [...this.store.values()].filter((city) => city.isActive);
  }
}

class InMemoryFranchiseeRepository extends FranchiseeRepository {
  private readonly franchisees = new Map<string, Franchisee>();
  private readonly cityLinks = new Map<string, Set<string>>();

  constructor(
    private readonly usersByEmail: Map<string, User>,
    private readonly usersById: Map<string, User>,
    private readonly cityRepository: InMemoryCityRepository,
  ) {
    super();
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

  async list(query: ListFranchiseesQuery): Promise<ListFranchiseesResult> {
    let items = [...this.franchisees.values()];

    if (query.search) {
      const term = query.search.toLowerCase();
      items = items.filter((f) =>
        f.name.toString().toLowerCase().includes(term),
      );
    }

    if (query.isActive !== undefined) {
      items = items.filter((f) => f.isActive === query.isActive);
    }

    if (query.cityId) {
      items = items.filter((f) =>
        this.cityLinks.get(f.id)?.has(query.cityId!),
      );
    }

    items.sort((a, b) =>
      a.name.toString().localeCompare(b.name.toString()),
    );

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = items.slice(skip, skip + query.limit);

    return {
      items: pageItems.map((f) => {
        const user = this.usersById.get(f.userId);
        return {
          id: f.id,
          name: f.name.toString(),
          email: user?.email.toString() ?? '',
          phone: f.phone.toString(),
          commissionRate: f.commissionRate.toNumber(),
          cityCount: this.cityLinks.get(f.id)?.size ?? 0,
          isActive: f.isActive,
        };
      }),
      total,
    };
  }

  async save(franchisee: Franchisee): Promise<void> {
    this.franchisees.set(franchisee.id, franchisee);
  }

  async existsEmail(
    email: string,
    excludeUserId?: string,
  ): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.usersByEmail.values()) {
      if (excludeUserId && user.id === excludeUserId) {
        continue;
      }
      if (user.email.toString().toLowerCase() === normalized) {
        return true;
      }
    }
    return false;
  }

  async hasActiveFranchiseeOnCity(
    cityId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean> {
    for (const franchisee of this.franchisees.values()) {
      if (!franchisee.isActive) {
        continue;
      }
      if (excludeFranchiseeId && franchisee.id === excludeFranchiseeId) {
        continue;
      }
      if (this.cityLinks.get(franchisee.id)?.has(cityId)) {
        return true;
      }
    }
    return false;
  }

  async countCities(franchiseeId: string): Promise<number> {
    return this.cityLinks.get(franchiseeId)?.size ?? 0;
  }

  async linkCity(franchiseeId: string, cityId: string): Promise<void> {
    const links = this.cityLinks.get(franchiseeId) ?? new Set<string>();
    links.add(cityId);
    this.cityLinks.set(franchiseeId, links);
  }

  async unlinkCity(franchiseeId: string, cityId: string): Promise<void> {
    this.cityLinks.get(franchiseeId)?.delete(cityId);
  }

  async swapCity(
    franchiseeId: string,
    fromCityId: string,
    toCityId: string,
  ): Promise<void> {
    const links = this.cityLinks.get(franchiseeId);
    if (!links) {
      return;
    }
    links.delete(fromCityId);
    links.add(toCityId);
  }

  async listCitiesByFranchiseeId(
    franchiseeId: string,
  ): Promise<FranchiseeCityDto[]> {
    const linked = this.cityLinks.get(franchiseeId);
    if (!linked) {
      return [];
    }

    const cities: FranchiseeCityDto[] = [];
    for (const cityId of linked) {
      const city = await this.cityRepository.findById(cityId);
      if (city) {
        cities.push({
          cityId: city.id,
          name: city.name.toString(),
          stateCode: city.stateCode.toString(),
          slug: city.slug.toString(),
          isActive: city.isActive,
        });
      }
    }
    return cities;
  }

  async findActiveByCity(cityId: string): Promise<ActiveFranchiseeByCityDto | null> {
    for (const franchisee of this.franchisees.values()) {
      if (!franchisee.isActive) {
        continue;
      }
      if (this.cityLinks.get(franchisee.id)?.has(cityId)) {
        return {
          franchiseeId: franchisee.id,
          franchiseeName: franchisee.name.toString(),
          commissionRate: franchisee.commissionRate.toNumber(),
          walletId: franchisee.asaasWalletId?.toString() ?? null,
        };
      }
    }
    return null;
  }

  async listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]> {
    const items: FranchiseeWalletPendencyDto[] = [];

    for (const franchisee of this.franchisees.values()) {
      if (!franchisee.isActive || franchisee.asaasWalletId) {
        continue;
      }

      const user = this.usersById.get(franchisee.userId);

      items.push({
        franchiseeId: franchisee.id,
        name: franchisee.name.toString(),
        email: user?.email.toString() ?? '',
        phone: franchisee.phone.toString(),
        commissionRate: franchisee.commissionRate.toNumber(),
        cityCount: this.cityLinks.get(franchisee.id)?.size ?? 0,
      });
    }

    items.sort((a, b) => a.name.localeCompare(b.name));
    return items;
  }

  async existsWalletId(
    walletId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean> {
    for (const franchisee of this.franchisees.values()) {
      if (excludeFranchiseeId && franchisee.id === excludeFranchiseeId) {
        continue;
      }
      if (franchisee.asaasWalletId?.toString() === walletId) {
        return true;
      }
    }
    return false;
  }
}

describe('Franchisees (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let cityRepository: InMemoryCityRepository;
  let usersByEmail: Map<string, User>;
  let usersById: Map<string, User>;

  const seededSuperAdmin = new User({
    id: SUPER_ADMIN_ID,
    email: SUPER_ADMIN_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'SUPER_ADMIN',
    mustChangePassword: true,
  });

  const seededFranchiseeUser = new User({
    id: FRANCHISEE_USER_ID,
    email: FRANCHISEE_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'FRANCHISEE',
    mustChangePassword: true,
  });

  beforeAll(async () => {
    usersByEmail = new Map([
      [SUPER_ADMIN_EMAIL, seededSuperAdmin],
      [FRANCHISEE_EMAIL, seededFranchiseeUser],
    ]);
    usersById = new Map([
      [seededSuperAdmin.id, seededSuperAdmin],
      [seededFranchiseeUser.id, seededFranchiseeUser],
    ]);

    cityRepository = new InMemoryCityRepository([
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

    const franchiseeRepository = new InMemoryFranchiseeRepository(
      usersByEmail,
      usersById,
      cityRepository,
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
        findByEmail: vi.fn(async (email: string) =>
          usersByEmail.get(email) ?? null,
        ),
        findById: vi.fn(async (id: string) => usersById.get(id) ?? null),
        save: vi.fn(async (user: User) => {
          usersByEmail.set(user.email.toString(), user);
          usersById.set(user.id, user);
          return user;
        }),
      })
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
      .overrideProvider(FranchiseeRepository)
      .useValue(franchiseeRepository)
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

  it('returns 401 on GET /franchisees without token', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisees')
      .expect(401);

    expect(response.body.reason).toBe('UNAUTHORIZED');
  });

  it('returns 403 on GET /franchisees with FRANCHISEE role', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisees')
      .set(
        'Authorization',
        `Bearer ${tokenFor({
          id: FRANCHISEE_USER_ID,
          email: FRANCHISEE_EMAIL,
          role: 'FRANCHISEE',
        })}`,
      )
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('creates a franchisee and returns temporaryPassword', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'João Silva',
        email: 'joao@example.com',
        phone: '11987654321',
        commissionRate: 12.5,
        cityIds: [CITY_A_ID],
      })
      .expect(201);

    expect(response.body.franchisee).toMatchObject({
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
      isActive: true,
    });
    expect(typeof response.body.temporaryPassword).toBe('string');
    expect(response.body.temporaryPassword.length).toBeGreaterThanOrEqual(16);
  });

  it('lists franchisees with SUPER_ADMIN token', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisees')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      name: 'João Silva',
      email: 'joao@example.com',
      cityCount: 1,
      commissionRate: 12.5,
    });
    expect(response.body.meta.total).toBe(1);
  });

  it('returns 409 FRANCHISEE_EMAIL_DUPLICATE for duplicate email', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Maria Santos',
        email: 'joao@example.com',
        phone: '21987654321',
        commissionRate: 10,
        cityIds: [CITY_B_ID],
      })
      .expect(409);

    expect(response.body.reason).toBe(FRANCHISEE_EMAIL_DUPLICATE_REASON);
  });

  it('returns 409 FRANCHISEE_CITY_OCCUPIED when city has active franchisee', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Pedro Costa',
        email: 'pedro@example.com',
        phone: '31987654321',
        commissionRate: 8,
        cityIds: [CITY_A_ID],
      })
      .expect(409);

    expect(response.body.reason).toBe(FRANCHISEE_CITY_OCCUPIED_REASON);
  });

  it('logs in franchisee with valid credentials and returns JWT', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'any-password' })
      .expect(200);

    expect(loginResponse.body.accessToken).toBeTypeOf('string');
    expect(loginResponse.body.user).toMatchObject({
      email: 'joao@example.com',
      role: 'FRANCHISEE',
      mustChangePassword: true,
    });
  });

  it('allows FRANCHISEE to change password and clears mustChangePassword', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    const changeResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .send({
        currentPassword: 'temp-password',
        newPassword: 'NewValidPass1!',
      })
      .expect(200);

    expect(changeResponse.body.user).toMatchObject({
      email: 'joao@example.com',
      role: 'FRANCHISEE',
      mustChangePassword: false,
    });
  });

  it('returns franchisee profile on GET /franchisee/me', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    const meResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/me')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .expect(200);

    expect(meResponse.body).toMatchObject({
      name: 'João Silva',
      email: 'joao@example.com',
      commissionRate: 12.5,
    });
    expect(meResponse.body.cities).toEqual([
      {
        cityId: CITY_A_ID,
        name: 'Curitiba',
        stateCode: 'PR',
        slug: 'curitiba-pr',
        isActive: true,
      },
    ]);
  });

  it('returns 403 on GET /franchisee/me for SUPER_ADMIN', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('returns wallet state on GET /franchisee/wallet', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    const walletResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .expect(200);

    expect(walletResponse.body).toEqual({
      walletId: null,
      commissionRate: 12.5,
    });
  });

  it('links wallet on PUT /franchisee/wallet', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    const updateResponse = await request(app.getHttpServer())
      .put('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .send({ walletId: WALLET_A_ID })
      .expect(200);

    expect(updateResponse.body).toEqual({
      walletId: WALLET_A_ID,
      commissionRate: 12.5,
    });

    const getResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .expect(200);

    expect(getResponse.body.walletId).toBe(WALLET_A_ID);
  });

  it('returns 409 FRANCHISEE_WALLET_DUPLICATE for wallet already linked', async () => {
    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    await request(app.getHttpServer())
      .post('/api/v1/franchisees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Maria Santos',
        email: 'maria@example.com',
        phone: '21987654321',
        commissionRate: 10,
        cityIds: [CITY_B_ID],
      })
      .expect(201);

    const joaoLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    await request(app.getHttpServer())
      .put('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${joaoLogin.body.accessToken}`)
      .send({ walletId: WALLET_A_ID })
      .expect(200);

    const mariaLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'maria@example.com', password: 'any-password' })
      .expect(200);

    const duplicateResponse = await request(app.getHttpServer())
      .put('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${mariaLogin.body.accessToken}`)
      .send({ walletId: WALLET_A_ID })
      .expect(409);

    expect(duplicateResponse.body.reason).toBe(
      FRANCHISEE_WALLET_DUPLICATE_REASON,
    );
  });

  it('unlinks wallet on PUT /franchisee/wallet with null', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(200);

    await request(app.getHttpServer())
      .put('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .send({ walletId: WALLET_B_ID })
      .expect(200);

    const unlinkResponse = await request(app.getHttpServer())
      .put('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .send({ walletId: null })
      .expect(200);

    expect(unlinkResponse.body).toEqual({
      walletId: null,
      commissionRate: 12.5,
    });
  });

  it('returns 403 on GET /franchisee/wallet for SUPER_ADMIN', async () => {
    const token = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/wallet')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('returns 401 INVALID_CREDENTIALS when inactive franchisee logs in', async () => {
    const adminToken = tokenFor({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/franchisees')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const franchiseeId = listResponse.body.data[0].id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/franchisees/${franchiseeId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(200);

    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'joao@example.com', password: 'temp-password' })
      .expect(401);

    expect(loginResponse.body.reason).toBe(INVALID_CREDENTIALS_REASON);
  });
});
