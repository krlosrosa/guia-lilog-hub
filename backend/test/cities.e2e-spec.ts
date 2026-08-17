import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '~/app.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { calculateSkip } from '~/common/pagination/pagination';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_SLUG_DUPLICATE_REASON,
} from '~/modules/cities/domain/city-reason-codes';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';

class InMemoryCityRepository extends CityRepository {
  private readonly store = new Map<string, City>();

  async save(city: City): Promise<City> {
    this.store.set(city.id, city);
    return city;
  }

  async findById(id: string): Promise<City | null> {
    return this.store.get(id) ?? null;
  }

  async existsByNameAndState(
    name: string,
    stateCode: string,
    excludeCityId?: string,
  ): Promise<boolean> {
    const normalizedName = name.trim().toLowerCase();
    const normalizedState = stateCode.trim().toUpperCase();

    for (const city of this.store.values()) {
      if (excludeCityId && city.id === excludeCityId) {
        continue;
      }
      if (
        city.name.toString().toLowerCase() === normalizedName &&
        city.stateCode.toString().toUpperCase() === normalizedState
      ) {
        return true;
      }
    }

    return false;
  }

  async existsBySlug(slug: string, excludeCityId?: string): Promise<boolean> {
    const normalizedSlug = slug.trim().toLowerCase();

    for (const city of this.store.values()) {
      if (excludeCityId && city.id === excludeCityId) {
        continue;
      }
      if (city.slug.toString().toLowerCase() === normalizedSlug) {
        return true;
      }
    }

    return false;
  }

  async existsByHostname(
    hostname: string,
    excludeCityId?: string,
  ): Promise<boolean> {
    const normalizedHostname = hostname.trim().toLowerCase();

    for (const city of this.store.values()) {
      if (excludeCityId && city.id === excludeCityId) {
        continue;
      }
      if (city.hostname?.toString().toLowerCase() === normalizedHostname) {
        return true;
      }
    }

    return false;
  }

  async list(query: ListCitiesQuery): Promise<ListCitiesResult> {
    let items = [...this.store.values()];

    if (query.search) {
      const term = query.search.toLowerCase();
      items = items.filter((city) =>
        city.name.toString().toLowerCase().includes(term),
      );
    }

    if (query.stateCode) {
      const uf = query.stateCode.toUpperCase();
      items = items.filter(
        (city) => city.stateCode.toString().toUpperCase() === uf,
      );
    }

    if (query.isActive !== undefined) {
      items = items.filter((city) => city.isActive === query.isActive);
    }

    items.sort((a, b) => a.name.toString().localeCompare(b.name.toString()));

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = items.slice(skip, skip + query.limit);

    return { items: pageItems, total };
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
    return [...this.store.values()]
      .filter((city) => city.isActive)
      .sort((a, b) => a.name.toString().localeCompare(b.name.toString()));
  }
}

describe('Cities (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let cityRepository: InMemoryCityRepository;

  const seededUser = new User({
    id: SUPER_ADMIN_ID,
    email: SUPER_ADMIN_EMAIL,
    passwordHash: '$2b$12$hashed',
    role: 'SUPER_ADMIN',
    mustChangePassword: true,
  });

  beforeAll(async () => {
    cityRepository = new InMemoryCityRepository();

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
          email === SUPER_ADMIN_EMAIL ? seededUser : null,
        ),
        findById: vi.fn(async (id: string) =>
          id === seededUser.id ? seededUser : null,
        ),
        save: vi.fn(async (user: User) => user),
      })
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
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

  function superAdminToken(): string {
    return jwtService.sign({
      sub: seededUser.id,
      email: SUPER_ADMIN_EMAIL,
      role: 'SUPER_ADMIN',
    });
  }

  it('returns 401 on GET /cities without token', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/cities')
      .expect(401);

    expect(response.body.reason).toBe('UNAUTHORIZED');
  });

  it('lists and creates a city with SUPER_ADMIN token', async () => {
    const token = superAdminToken();

    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Curitiba', stateCode: 'PR', slug: 'curitiba-pr' })
      .expect(201);

    expect(createResponse.body.city).toMatchObject({
      name: 'Curitiba',
      stateCode: 'PR',
      slug: 'curitiba-pr',
      hostname: null,
      country: 'Brasil',
      isActive: true,
    });

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listResponse.body.data).toHaveLength(1);
    expect(listResponse.body.data[0]).toMatchObject({
      name: 'Curitiba',
      stateCode: 'PR',
    });
    expect(listResponse.body.meta.total).toBe(1);
  });

  it('returns 409 CITY_DUPLICATE when name+UF already exists', async () => {
    const token = superAdminToken();

    const response = await request(app.getHttpServer())
      .post('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'curitiba', stateCode: 'pr', slug: 'curitiba-pr' })
      .expect(409);

    expect(response.body.reason).toBe(CITY_DUPLICATE_REASON);
  });

  it('returns 409 CITY_SLUG_DUPLICATE when slug already exists', async () => {
    const token = superAdminToken();

    const response = await request(app.getHttpServer())
      .post('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Pinhais', stateCode: 'PR', slug: 'curitiba-pr' })
      .expect(409);

    expect(response.body.reason).toBe(CITY_SLUG_DUPLICATE_REASON);
  });

  it('returns 409 CITY_HOSTNAME_DUPLICATE when hostname already exists', async () => {
    const token = superAdminToken();

    await request(app.getHttpServer())
      .post('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Londrina',
        stateCode: 'PR',
        slug: 'londrina-pr',
        hostname: 'londrina.example.com',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Maringá',
        stateCode: 'PR',
        slug: 'maringa-pr',
        hostname: 'londrina.example.com',
      })
      .expect(409);

    expect(response.body.reason).toBe(CITY_HOSTNAME_DUPLICATE_REASON);
  });

  it('reflects toggle status in subsequent listing', async () => {
    const token = superAdminToken();
    const cityId = (
      await request(app.getHttpServer())
        .get('/api/v1/cities')
        .set('Authorization', `Bearer ${token}`)
    ).body.data[0].id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/cities/${cityId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isActive: false })
      .expect(200);

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/cities')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listResponse.body.data[0].isActive).toBe(false);
  });
});
