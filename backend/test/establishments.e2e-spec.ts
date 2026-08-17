import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { calculateSkip } from '~/common/pagination/pagination';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import { CompletenessService } from '~/modules/establishments/domain/completeness.service';
import {
  EstablishmentPhotoRepository,
  type EstablishmentPhoto,
} from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_SLUG_DUPLICATE_REASON,
  PROFILE_PHONE_REQUIRED_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  EstablishmentRepository,
  type EstablishmentListItem,
  type ListEstablishmentsQuery,
  type ListEstablishmentsResult,
  type ListPublicEstablishmentsQuery,
  type ListPublicEstablishmentsResult,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { SlugGenerator } from '~/modules/establishments/domain/slug-generator.service';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';
import type { EstablishmentClassificationSource } from '~/modules/establishments/domain/establishment-reason-codes';
import { InMemoryCityTaxonomyRepository } from '~/testing/fakes/in-memory-city-taxonomy.repository';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';
const OTHER_OWNER_USER_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_OWNER_EMAIL = 'other.owner@example.com';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const RESTAURANT_CATEGORY_ID = '55555555-5555-4555-8555-555555555555';

class FakeAiTextProvider extends AiTextProviderPort {
  async generate<TSchema>(input: {
    systemPrompt: string;
    briefing: Array<{ slot: string; question: string; value: string }>;
    directInstruction: string | null;
    outputSchema: TSchema;
  }) {
    const instruction = input.directInstruction ?? '';
    const normalized = instruction.toLowerCase();

    if (instruction.includes('__FAIL__')) {
      throw new Error('AI unavailable');
    }

    if (
      normalized.includes('horario') ||
      normalized.includes('horário') ||
      /seg/.test(normalized) ||
      normalized.includes('domingo') ||
      normalized.includes('sábado') ||
      normalized.includes('sabado')
    ) {
      const weekday = {
        closed: false,
        intervals: [{ open: '09:00', close: '18:00' }],
      };
      const closedDay = { closed: true, intervals: [] as Array<{ open: string; close: string }> };

      return {
        monday: weekday,
        tuesday: weekday,
        wednesday: weekday,
        thursday: weekday,
        friday: weekday,
        saturday: { closed: false, intervals: [{ open: '09:00', close: '12:00' }] },
        sunday: closedDay,
      };
    }

    return {
      description: 'Padaria artesanal com pães frescos todos os dias.',
    };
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

class InMemoryEstablishmentRepository extends EstablishmentRepository {
  private readonly store = new Map<string, Establishment>();

  async findById(id: string): Promise<Establishment | null> {
    const establishment = this.store.get(id);
    if (!establishment || establishment.deletedAt) {
      return null;
    }
    return establishment;
  }

  async findByIds(ids: string[]): Promise<Map<string, Establishment>> {
    const result = new Map<string, Establishment>();

    for (const id of ids) {
      const establishment = await this.findById(id);
      if (establishment) {
        result.set(id, establishment);
      }
    }

    return result;
  }

  async findByIdForOwner(
    id: string,
    ownerId: string,
    cityId: string,
  ): Promise<Establishment | null> {
    const establishment = await this.findById(id);
    if (!establishment) {
      return null;
    }

    if (
      establishment.ownerId !== ownerId ||
      establishment.cityId !== cityId
    ) {
      return null;
    }

    return establishment;
  }

  async save(establishment: Establishment): Promise<void> {
    this.store.set(establishment.id, establishment);
  }

  async existsSlugInCity(
    slug: string,
    cityId: string,
    excludeEstablishmentId?: string,
  ): Promise<boolean> {
    const normalized = slug.toLowerCase();

    for (const establishment of this.store.values()) {
      if (establishment.deletedAt) {
        continue;
      }
      if (establishment.cityId !== cityId) {
        continue;
      }
      if (
        excludeEstablishmentId &&
        establishment.id === excludeEstablishmentId
      ) {
        continue;
      }
      if (establishment.slug.toString().toLowerCase() === normalized) {
        return true;
      }
    }

    return false;
  }

  async listSlugsByCity(cityId: string): Promise<string[]> {
    const slugs: string[] = [];

    for (const establishment of this.store.values()) {
      if (establishment.deletedAt || establishment.cityId !== cityId) {
        continue;
      }
      slugs.push(establishment.slug.toString());
    }

    return slugs;
  }

  async list(query: ListEstablishmentsQuery): Promise<ListEstablishmentsResult> {
    let items = [...this.store.values()].filter(
      (establishment) =>
        !establishment.deletedAt &&
        establishment.ownerId === query.ownerId &&
        establishment.cityId === query.cityId,
    );

    items.sort((a, b) => a.name.localeCompare(b.name));

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = items.slice(skip, skip + query.limit);

    return {
      items: pageItems.map((establishment) => this.toListItem(establishment)),
      total,
    };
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

    items.sort((a, b) => a.name.localeCompare(b.name));

    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    const pageItems = items.slice(skip, skip + query.limit);

    return {
      items: pageItems.map((establishment) => ({
        id: establishment.id,
        name: establishment.name,
        slug: establishment.slug.toString(),
        category: establishment.category?.toString() ?? null,
        addressSummary: establishment.addressSummary(),
        coverPhotoKey: establishment.coverPhotoKey,
      })),
      total,
    };
  }

  async applyBillingEligibility(): Promise<number> {
    return 0;
  }

  async updateCategoryId(): Promise<void> {
    return;
  }

  async updateClassification(
    id: string,
    leafCategoryId: string,
    categorySource: EstablishmentClassificationSource,
  ): Promise<void> {
    const establishment = this.store.get(id);
    if (!establishment) {
      return;
    }

    establishment.applyClassification({
      leafCategoryId,
      categoryId: leafCategoryId,
      subcategoryId: null,
      categoryName: 'Restaurante',
      subcategoryName: null,
      categorySource,
    });
  }

  private toListItem(establishment: Establishment): EstablishmentListItem {
    const completenessInput = establishment.toCompletenessInput();

    return {
      id: establishment.id,
      name: establishment.name,
      category: completenessInput.category as EstablishmentListItem['category'],
      addressSummary: establishment.addressSummary(),
      isComplete: establishment.isComplete,
      isActive: establishment.isActive,
      resumeGroupHint: CompletenessService.resumeGroupHint(completenessInput),
    };
  }
}

class InMemoryEstablishmentPhotoRepository extends EstablishmentPhotoRepository {
  private readonly store = new Map<string, EstablishmentPhoto>();

  async listByEstablishmentId(
    establishmentId: string,
  ): Promise<EstablishmentPhoto[]> {
    return [...this.store.values()]
      .filter((photo) => photo.establishmentId === establishmentId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async countByEstablishmentId(establishmentId: string): Promise<number> {
    let count = 0;
    for (const photo of this.store.values()) {
      if (photo.establishmentId === establishmentId) {
        count += 1;
      }
    }
    return count;
  }

  async findById(photoId: string): Promise<EstablishmentPhoto | null> {
    return this.store.get(photoId) ?? null;
  }

  async create(input: {
    establishmentId: string;
    storageKey: string;
    sortOrder: number;
  }): Promise<EstablishmentPhoto> {
    const photo: EstablishmentPhoto = {
      id: crypto.randomUUID(),
      establishmentId: input.establishmentId,
      storageKey: input.storageKey,
      sortOrder: input.sortOrder,
      createdAt: new Date(),
    };
    this.store.set(photo.id, photo);
    return photo;
  }

  async deleteById(photoId: string): Promise<void> {
    this.store.delete(photoId);
  }
}

describe('Establishments (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let establishmentRepository: InMemoryEstablishmentRepository;

  const usersById = new Map<string, User>();
  const ownersByUserId = new Map<string, EstablishmentOwner>();

  const userRepositoryMock = {
    findByEmail: vi.fn(async (email: string) => {
      for (const user of usersById.values()) {
        if (user.email.toString() === email) {
          return user;
        }
      }
      return null;
    }),
    findById: vi.fn(async (id: string) => usersById.get(id) ?? null),
    save: vi.fn(async (user: User) => {
      usersById.set(user.id, user);
      return user;
    }),
  };

  const establishmentOwnerRepositoryMock = {
    findByUserId: vi.fn(
      async (userId: string) => ownersByUserId.get(userId) ?? null,
    ),
    save: vi.fn(async (owner: EstablishmentOwner) => {
      ownersByUserId.set(owner.userId, owner);
      return owner;
    }),
  };

  beforeAll(async () => {
    const ownerUser = new User({
      id: OWNER_USER_ID,
      email: OWNER_EMAIL,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: 'google-sub-owner',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
    const otherOwnerUser = new User({
      id: OTHER_OWNER_USER_ID,
      email: OTHER_OWNER_EMAIL,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: 'google-sub-other-owner',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
    const franchiseeUser = new User({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      passwordHash: '$2b$12$hashed',
      role: 'FRANCHISEE',
    });
    const superAdminUser = new User({
      id: SUPER_ADMIN_ID,
      email: SUPER_ADMIN_EMAIL,
      passwordHash: '$2b$12$hashed',
      role: 'SUPER_ADMIN',
    });

    usersById.set(ownerUser.id, ownerUser);
    usersById.set(otherOwnerUser.id, otherOwnerUser);
    usersById.set(franchiseeUser.id, franchiseeUser);
    usersById.set(superAdminUser.id, superAdminUser);

    ownersByUserId.set(
      OWNER_USER_ID,
      new EstablishmentOwner({
        userId: OWNER_USER_ID,
        name: 'Owner Name',
        phone: '11987654321',
      }),
    );
    ownersByUserId.set(
      OTHER_OWNER_USER_ID,
      new EstablishmentOwner({
        userId: OTHER_OWNER_USER_ID,
        name: 'Other Owner',
        phone: '21987654321',
      }),
    );

    const cityRepository = new InMemoryCityRepository([
      new City({
        id: CITY_ID,
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
        country: 'Brasil',
        isActive: true,
      }),
    ]);

    establishmentRepository = new InMemoryEstablishmentRepository();
    const establishmentPhotoRepository =
      new InMemoryEstablishmentPhotoRepository();
    const cityTaxonomyRepository = new InMemoryCityTaxonomyRepository();
    cityTaxonomyRepository.seedGlobalCategory({
      id: RESTAURANT_CATEGORY_ID,
      slug: 'restaurante',
      name: 'Restaurante',
      legacyEnum: 'RESTAURANT',
    });

    const drizzleTransaction = {
      delete: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {
          transaction: vi.fn(async (callback: (tx: typeof drizzleTransaction) => Promise<void>) =>
            callback(drizzleTransaction),
          ),
        },
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(UserRepository)
      .useValue(userRepositoryMock)
      .overrideProvider(EstablishmentOwnerRepository)
      .useValue(establishmentOwnerRepositoryMock)
      .overrideProvider(CityRepository)
      .useValue(cityRepository)
      .overrideProvider(EstablishmentRepository)
      .useValue(establishmentRepository)
      .overrideProvider(EstablishmentPhotoRepository)
      .useValue(establishmentPhotoRepository)
      .overrideProvider(CityTaxonomyRepository)
      .useValue(cityTaxonomyRepository)
      .overrideProvider(TaxonomyRepository)
      .useValue({
        findCategoryIdByLegacyEnum: vi.fn(async () => 'category-id'),
        findEstablishmentSemanticSource: vi.fn(async () => null),
        findAttributeIdsBySlugs: vi.fn(async () => new Map()),
        findSynonymsForCategoryIds: vi.fn(async () => []),
      })
      .overrideProvider(SemanticIndexTriggerService)
      .useValue({ triggerIfSourceChanged: vi.fn(async () => undefined) })
      .overrideProvider(AiTextProviderPort)
      .useClass(FakeAiTextProvider)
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

  function ownerHeaders(userId = OWNER_USER_ID, email = OWNER_EMAIL) {
    return {
      Authorization: `Bearer ${tokenFor({
        id: userId,
        email,
        role: 'ESTABLISHMENT_OWNER',
      })}`,
      [CITY_CONTEXT_HEADER]: CITY_ID,
    };
  }

  it('returns 401 on GET /establishments without token', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/establishments')
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(401);

    expect(response.body.reason).toBe('UNAUTHORIZED');
  });

  it('returns 403 on GET /establishments with FRANCHISEE role', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/establishments')
      .set('Authorization', `Bearer ${tokenFor({
        id: FRANCHISEE_USER_ID,
        email: FRANCHISEE_EMAIL,
        role: 'FRANCHISEE',
      })}`)
      .set(CITY_CONTEXT_HEADER, CITY_ID)
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('returns 409 PROFILE_PHONE_REQUIRED when owner has no phone', async () => {
    ownersByUserId.set(
      OWNER_USER_ID,
      EstablishmentOwner.createNew({
        userId: OWNER_USER_ID,
        name: 'Owner Without Phone',
      }),
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Padaria Central' })
      .expect(409);

    expect(response.body.reason).toBe(PROFILE_PHONE_REQUIRED_REASON);

    ownersByUserId.set(
      OWNER_USER_ID,
      new EstablishmentOwner({
        userId: OWNER_USER_ID,
        name: 'Owner Name',
        phone: '11987654321',
      }),
    );
  });

  it('creates establishment with name only and completes via section PATCHes (RF13–RF23)', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Padaria Central' })
      .expect(201);

    expect(createResponse.body.establishment).toMatchObject({
      name: 'Padaria Central',
      slug: 'padaria-central',
      isComplete: false,
      cityId: CITY_ID,
    });

    const establishmentId = createResponse.body.establishment.id as string;

    const profileResponse = await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({
        categoryId: RESTAURANT_CATEGORY_ID,
        address: {
          cep: '17015-000',
          street: 'Rua Sete de Setembro',
          number: '100',
          neighborhood: 'Centro',
        },
      })
      .expect(200);

    expect(profileResponse.body.establishment.isComplete).toBe(false);

    const contactResponse = await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/contact`)
      .set(ownerHeaders())
      .send({ phone: '14999998888' })
      .expect(200);

    expect(contactResponse.body.establishment).toMatchObject({
      isComplete: true,
      categoryId: RESTAURANT_CATEGORY_ID,
      phone: '14999998888',
    });

    const listResponse = await request(app.getHttpServer())
      .get('/api/v1/establishments')
      .set(ownerHeaders())
      .expect(200);

    expect(listResponse.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: establishmentId,
          name: 'Padaria Central',
          isComplete: true,
          resumeGroupHint: null,
        }),
      ]),
    );
  });

  it('returns 409 ESTABLISHMENT_SLUG_DUPLICATE when slug collides in city', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Cafe Bauru' })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Cafe Bauru' })
      .expect(201);

    expect(first.body.establishment.slug).toBe('cafe-bauru');
    expect(second.body.establishment.slug).toBe('cafe-bauru-2');

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${first.body.establishment.id}/identity`)
      .set(ownerHeaders())
      .send({ slug: 'cafe-bauru-2' })
      .expect(409);

    expect(response.body.reason).toBe(ESTABLISHMENT_SLUG_DUPLICATE_REASON);
  });

  it('returns 403 ESTABLISHMENT_FORBIDDEN for cross-owner access', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Salão Beleza' })
      .expect(201);

    const establishmentId = createResponse.body.establishment.id as string;

    const response = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${establishmentId}`)
      .set(ownerHeaders(OTHER_OWNER_USER_ID, OTHER_OWNER_EMAIL))
      .expect(403);

    expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
  });

  it('auto-disambiguates slug on create when name collides', async () => {
    const existingSlugs = await establishmentRepository.listSlugsByCity(CITY_ID);
    const slug = SlugGenerator.generateUniqueSlug('Loja Nova', existingSlugs);

    const response = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders())
      .send({ name: 'Loja Nova' })
      .expect(201);

    expect(response.body.establishment.slug).toBe(slug);
  });

  describe('establishment geolocation (PATCH profile + GET)', () => {
    const baseAddress = {
      cep: '17015-000',
      street: 'Rua Sete de Setembro',
      number: '100',
      neighborhood: 'Centro',
      city: 'Bauru',
      state: 'SP',
    };

    async function createEstablishmentWithAddress(): Promise<string> {
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/establishments')
        .set(ownerHeaders())
        .send({ name: `Geo Test ${crypto.randomUUID()}` })
        .expect(201);

      const establishmentId = createResponse.body.establishment.id as string;

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          categoryId: RESTAURANT_CATEGORY_ID,
          address: baseAddress,
        })
        .expect(200);

      return establishmentId;
    }

    it('PATCH profile with lat/lng -> GET returns coordinates', async () => {
      const establishmentId = await createEstablishmentWithAddress();
      const lat = -22.3145;
      const lng = -49.0606;

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          address: {
            ...baseAddress,
            lat,
            lng,
          },
        })
        .expect(200);

      const getResponse = await request(app.getHttpServer())
        .get(`/api/v1/establishments/${establishmentId}`)
        .set(ownerHeaders())
        .expect(200);

      expect(getResponse.body.establishment).toMatchObject({
        lat,
        lng,
        addressCity: 'Bauru',
        addressState: 'SP',
      });
    });

    it('PATCH without lat/lng preserves existing coordinates', async () => {
      const establishmentId = await createEstablishmentWithAddress();
      const lat = -22.3145;
      const lng = -49.0606;

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          address: {
            ...baseAddress,
            lat,
            lng,
          },
        })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          address: {
            ...baseAddress,
            city: 'Bauru Atualizada',
          },
        })
        .expect(200);

      const getResponse = await request(app.getHttpServer())
        .get(`/api/v1/establishments/${establishmentId}`)
        .set(ownerHeaders())
        .expect(200);

      expect(getResponse.body.establishment).toMatchObject({
        lat,
        lng,
        addressCity: 'Bauru Atualizada',
        addressState: 'SP',
      });
    });

    it('PATCH with locationCleared=true clears location', async () => {
      const establishmentId = await createEstablishmentWithAddress();

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          address: {
            ...baseAddress,
            lat: -22.3145,
            lng: -49.0606,
          },
        })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/establishments/${establishmentId}/profile`)
        .set(ownerHeaders())
        .send({
          address: {
            ...baseAddress,
            locationCleared: true,
          },
        })
        .expect(200);

      const getResponse = await request(app.getHttpServer())
        .get(`/api/v1/establishments/${establishmentId}`)
        .set(ownerHeaders())
        .expect(200);

      expect(getResponse.body.establishment.lat).toBeNull();
      expect(getResponse.body.establishment.lng).toBeNull();
    });
  });

  describe('POST :id/ai-suggestions', () => {
    async function createEstablishmentForAi(): Promise<string> {
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/establishments')
        .set(ownerHeaders())
        .send({ name: `AI Test ${crypto.randomUUID()}` })
        .expect(201);

      return createResponse.body.establishment.id as string;
    }

    it('returns description suggestion without persisting', async () => {
      const establishmentId = await createEstablishmentForAi();

      const before = await request(app.getHttpServer())
        .get(`/api/v1/establishments/${establishmentId}`)
        .set(ownerHeaders())
        .expect(200);

      const response = await request(app.getHttpServer())
        .post(`/api/v1/establishments/${establishmentId}/ai-suggestions`)
        .set(ownerHeaders())
        .send({
          field: 'description',
          prompt: 'Somos uma padaria artesanal',
        })
        .expect(200);

      expect(response.body).toEqual({
        field: 'description',
        suggestion: {
          description: 'Padaria artesanal com pães frescos todos os dias.',
        },
      });

      const after = await request(app.getHttpServer())
        .get(`/api/v1/establishments/${establishmentId}`)
        .set(ownerHeaders())
        .expect(200);

      expect(after.body.establishment.description).toBe(
        before.body.establishment.description,
      );
    });

    it('returns hours suggestion validated by BusinessHoursValue', async () => {
      const establishmentId = await createEstablishmentForAi();

      const response = await request(app.getHttpServer())
        .post(`/api/v1/establishments/${establishmentId}/ai-suggestions`)
        .set(ownerHeaders())
        .send({
          field: 'hours',
          prompt: 'Seg–sex 9–18, sábado até 12, domingo fechado',
        })
        .expect(200);

      expect(response.body.field).toBe('hours');
      expect(response.body.suggestion.businessHours).toMatchObject({
        monday: { intervals: [{ open: '09:00', close: '18:00' }] },
        sunday: { closed: true },
      });
    });

    it('returns 403 for cross-owner ai-suggestions', async () => {
      const establishmentId = await createEstablishmentForAi();

      const response = await request(app.getHttpServer())
        .post(`/api/v1/establishments/${establishmentId}/ai-suggestions`)
        .set(ownerHeaders(OTHER_OWNER_USER_ID, OTHER_OWNER_EMAIL))
        .send({
          field: 'description',
          prompt: 'Teste',
        })
        .expect(403);

      expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
    });
  });
});
