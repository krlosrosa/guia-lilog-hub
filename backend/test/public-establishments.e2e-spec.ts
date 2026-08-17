import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import {
  EstablishmentRepository,
  type ListPublicEstablishmentsQuery,
  type ListPublicEstablishmentsResult,
  type PublicEstablishmentListItem,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { isBillingVitrineEligibleAt } from '~/modules/establishments/domain/establishment-vitrine-eligibility';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OWNER_ID = '33333333-3333-4333-8333-333333333333';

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

  async findById(): Promise<City | null> {
    return null;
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

  async list(): Promise<{ items: City[]; total: number }> {
    return { items: [], total: 0 };
  }

  async findByHostname(): Promise<City | null> {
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

class InMemoryEstablishmentRepository extends EstablishmentRepository {
  private readonly store = new Map<string, Establishment>();

  constructor(initial: Establishment[] = []) {
    super();
    for (const establishment of initial) {
      this.store.set(establishment.id, establishment);
    }
  }

  async findById(): Promise<Establishment | null> {
    return null;
  }

  async findByIdForOwner(): Promise<Establishment | null> {
    return null;
  }

  async save(establishment: Establishment): Promise<void> {
    this.store.set(establishment.id, establishment);
  }

  async existsSlugInCity(): Promise<boolean> {
    return false;
  }

  async listSlugsByCity(): Promise<string[]> {
    return [];
  }

  async list(): Promise<{ items: []; total: 0 }> {
    return { items: [], total: 0 };
  }

  async findByIds(): Promise<Map<string, Establishment>> {
    return new Map();
  }

  async applyBillingEligibility(): Promise<number> {
    return 0;
  }

  async listPublicByCity(
    query: ListPublicEstablishmentsQuery,
  ): Promise<ListPublicEstablishmentsResult> {
    let items = [...this.store.values()].filter(
      (establishment) =>
        !establishment.deletedAt &&
        establishment.cityId === query.cityId &&
        establishment.isActive &&
        establishment.isComplete,
    );

    if (query.applyBillingVitrineGate) {
      items = items.filter((establishment) =>
        isBillingVitrineEligibleAt({
          billingEligible: establishment.billingEligible,
          billingEligibleUntil: establishment.billingEligibleUntil,
        }),
      );
    }

    items.sort((a, b) => a.name.localeCompare(b.name));

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = items.slice(skip, skip + query.limit);

    return {
      items: pageItems.map((establishment) => this.toPublicListItem(establishment)),
      total,
    };
  }

  private toPublicListItem(
    establishment: Establishment,
  ): PublicEstablishmentListItem {
    return {
      id: establishment.id,
      name: establishment.name,
      slug: establishment.slug.toString(),
      category: establishment.category?.toString() ?? null,
      addressSummary: establishment.addressSummary(),
      coverPhotoKey: establishment.coverPhotoKey,
    };
  }
}

function createCompleteEstablishment(input: {
  id: string;
  name: string;
  slug: string;
  isActive?: boolean;
  isComplete?: boolean;
  coverPhotoKey?: string | null;
  billingEligible?: boolean;
  billingEligibleUntil?: Date | null;
}): Establishment {
  return new Establishment({
    id: input.id,
    ownerId: OWNER_ID,
    cityId: CITY_ID,
    name: input.name,
    slug: input.slug,
    category: 'RESTAURANT',
    cep: '17000-000',
    street: 'Rua A',
    number: '10',
    neighborhood: 'Centro',
    phone: '14999999999',
    coverPhotoKey: input.coverPhotoKey ?? null,
    isComplete: input.isComplete ?? true,
    isActive: input.isActive ?? true,
    billingEligible: input.billingEligible,
    billingEligibleUntil: input.billingEligibleUntil,
  });
}

describe('Public establishments (e2e)', () => {
  let app: INestApplication;

  const activeCity = new City({
    id: CITY_ID,
    name: 'Bauru',
    stateCode: 'SP',
    slug: 'bauru-sp',
    hostname: 'bauru.guia.local',
    isActive: true,
  });

  beforeAll(async () => {
    const establishments = [
      createCompleteEstablishment({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Alpha Restaurante',
        slug: 'alpha-restaurante',
        coverPhotoKey: 'establishments/111/cover/a.jpg',
      }),
      createCompleteEstablishment({
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Beta Inativo',
        slug: 'beta-inativo',
        isActive: false,
      }),
      createCompleteEstablishment({
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Gamma Incompleto',
        slug: 'gamma-incompleto',
        isComplete: false,
      }),
    ];

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(CityRepository)
      .useValue(new InMemoryCityRepository([activeCity]))
      .overrideProvider(EstablishmentRepository)
      .useValue(new InMemoryEstablishmentRepository(establishments))
      .overrideProvider(MediaStoragePort)
      .useValue({
        getPublicUrl: (key: string | null) =>
          key ? `http://localhost:3002/api/v1/media/${key}` : null,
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
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists only active and complete establishments for a valid city slug', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/cities/bauru-sp/establishments')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      name: 'Alpha Restaurante',
      slug: 'alpha-restaurante',
      category: 'RESTAURANT',
      addressSummary: 'Rua A, 10 — Centro',
      coverUrl:
        'http://localhost:3002/api/v1/media/establishments/111/cover/a.jpg',
    });
    expect(response.body.data[0]).not.toHaveProperty('ownerId');
    expect(response.body.data[0]).not.toHaveProperty('phone');
    expect(response.body.meta.total).toBe(1);
  });

  it('returns 404 when city slug does not exist', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/cities/unknown-city/establishments')
      .expect(404);

    expect(response.body.reason).toBe(CITY_NOT_FOUND_REASON);
  });
});

describe('Public establishments with billing vitrine gate enabled (e2e)', () => {
  let app: INestApplication;

  const activeCity = new City({
    id: CITY_ID,
    name: 'Bauru',
    stateCode: 'SP',
    slug: 'bauru-sp',
    hostname: 'bauru.guia.local',
    isActive: true,
  });

  beforeAll(async () => {
    const establishments = [
      createCompleteEstablishment({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Alpha Restaurante',
        slug: 'alpha-restaurante',
      }),
      createCompleteEstablishment({
        id: '44444444-4444-4444-8444-444444444444',
        name: 'Delta Suspenso',
        slug: 'delta-suspenso',
        billingEligible: false,
      }),
      createCompleteEstablishment({
        id: '55555555-5555-4555-8555-555555555555',
        name: 'Epsilon Expirado',
        slug: 'epsilon-expirado',
        billingEligible: true,
        billingEligibleUntil: new Date('2020-01-01T00:00:00.000Z'),
      }),
    ];

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(CityRepository)
      .useValue(new InMemoryCityRepository([activeCity]))
      .overrideProvider(EstablishmentRepository)
      .useValue(new InMemoryEstablishmentRepository(establishments))
      .overrideProvider(MediaStoragePort)
      .useValue({
        getPublicUrl: (key: string | null) =>
          key ? `http://localhost:3002/api/v1/media/${key}` : null,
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

    const configService = moduleRef.get(ConfigService);
    const originalGet = configService.get.bind(configService);
    vi.spyOn(configService, 'get').mockImplementation(
      (key: string, defaultValue?: unknown) => {
        if (key === 'BILLING_VITRINE_GATE_ENABLED') {
          return true;
        }

        return originalGet(key, defaultValue);
      },
    );

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('excludes ineligible establishments and expired windows from total', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/cities/bauru-sp/establishments')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].slug).toBe('alpha-restaurante');
    expect(response.body.meta.total).toBe(1);
  });
});
