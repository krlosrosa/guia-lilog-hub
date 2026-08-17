import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { CITY_CONTEXT_HEADER } from '~/common/city-context/city-context.constants';
import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';
import { SemanticIndexTriggerService } from '~/modules/discovery/application/semantic-index-trigger.service';
import {
  ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
  ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  EstablishmentPhotoRepository,
  type EstablishmentPhoto,
} from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  EstablishmentRepository,
  type ListEstablishmentsQuery,
  type ListEstablishmentsResult,
} from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import { InMemoryCityTaxonomyRepository } from '~/testing/fakes/in-memory-city-taxonomy.repository';
import { InMemoryCurationRepository } from '~/testing/fakes/in-memory-curation.repository';

const OWNER_A_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_A_EMAIL = 'owner.a@example.com';
const OWNER_B_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_B_EMAIL = 'owner.b@example.com';
const FRANCHISEE_USER_ID = '33333333-3333-4333-8333-333333333333';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const CITY_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CITY_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ALIMENTACAO_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SAUDE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const LOCAL_SERVICOS_ID = '10101010-1010-4010-8010-101010101010';
const LOCAL_SUB_ID = '12121212-1212-4212-8212-121212121212';
const CITY_B_LOCAL_ID = '20202020-2020-4020-8020-202020202020';
const ATTR_WIFI_ID = '44444444-4444-4444-8444-444444444444';
const ATTR_LOCAL_A_ID = '55555555-5555-4555-8555-555555555555';

class InMemoryEstablishmentPhotoRepository extends EstablishmentPhotoRepository {
  async listByEstablishmentId(): Promise<EstablishmentPhoto[]> {
    return [];
  }

  async countByEstablishmentId(): Promise<number> {
    return 0;
  }

  async findById(): Promise<EstablishmentPhoto | null> {
    return null;
  }

  async create(): Promise<EstablishmentPhoto> {
    throw new Error('not implemented');
  }

  async deleteById(): Promise<void> {
    return;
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
    const items = [...this.store.values()];
    const total = items.length;
    const skip = calculateSkip(query.page, query.limit);
    return { items: items.slice(skip, skip + query.limit), total };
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
    if (
      !establishment ||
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

  async existsSlugInCity(): Promise<boolean> {
    return false;
  }

  async listSlugsByCity(): Promise<string[]> {
    return [];
  }

  async list(
    query: ListEstablishmentsQuery,
  ): Promise<ListEstablishmentsResult> {
    const items = [...this.store.values()].filter(
      (establishment) =>
        !establishment.deletedAt &&
        establishment.ownerId === query.ownerId &&
        establishment.cityId === query.cityId,
    );
    return { items: [], total: items.length };
  }

  async listPublicByCity(): Promise<{ items: []; total: 0 }> {
    return { items: [], total: 0 };
  }

  async applyBillingEligibility(): Promise<number> {
    return 0;
  }

  async updateCategoryId(): Promise<void> {
    return;
  }

  async updateClassification(): Promise<void> {
    return;
  }
}

describe('Establishment owner taxonomy (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let cityTaxonomyRepository: InMemoryCityTaxonomyRepository;
  let curationRepository: InMemoryCurationRepository;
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
    cityTaxonomyRepository = new InMemoryCityTaxonomyRepository();
    curationRepository = new InMemoryCurationRepository();
    establishmentRepository = new InMemoryEstablishmentRepository();

    cityTaxonomyRepository.seedGlobalCategory({
      id: ALIMENTACAO_ID,
      slug: 'alimentacao',
      name: 'Alimentação',
      parentId: null,
      sortOrder: 1,
    });
    cityTaxonomyRepository.seedGlobalCategory({
      id: SAUDE_ID,
      slug: 'saude',
      name: 'Saúde',
      parentId: null,
      sortOrder: 2,
    });
    cityTaxonomyRepository.seedLocalCategory(CITY_A, {
      id: LOCAL_SERVICOS_ID,
      slug: 'servicos-locais',
      name: 'Serviços locais',
      parentId: null,
      sortOrder: 10,
    });
    cityTaxonomyRepository.seedLocalCategory(CITY_A, {
      id: LOCAL_SUB_ID,
      slug: 'acai-de-tigela',
      name: 'Açaí de tigela',
      parentId: ALIMENTACAO_ID,
      sortOrder: 11,
    });
    cityTaxonomyRepository.seedLocalCategory(CITY_B, {
      id: CITY_B_LOCAL_ID,
      slug: 'bar-sorocaba',
      name: 'Bar Sorocaba',
      parentId: null,
      sortOrder: 1,
    });
    cityTaxonomyRepository.seedGlobalAttribute({
      id: ATTR_WIFI_ID,
      slug: 'wifi',
      name: 'Wi-Fi',
    });
    cityTaxonomyRepository.seedLocalAttribute(CITY_A, {
      id: ATTR_LOCAL_A_ID,
      slug: 'estacionamento-local',
      name: 'Estacionamento local',
    });
    cityTaxonomyRepository.linkAttributeCategory(ATTR_WIFI_ID, ALIMENTACAO_ID);
    cityTaxonomyRepository.linkAttributeCategory(ATTR_WIFI_ID, LOCAL_SUB_ID);
    cityTaxonomyRepository.linkAttributeCategory(
      ATTR_WIFI_ID,
      LOCAL_SERVICOS_ID,
    );
    cityTaxonomyRepository.linkAttributeCategory(
      ATTR_LOCAL_A_ID,
      LOCAL_SERVICOS_ID,
    );
    await cityTaxonomyRepository.setActivation(
      CITY_A,
      'CATEGORY',
      SAUDE_ID,
      false,
    );

    curationRepository.registerCategoryName(ALIMENTACAO_ID, 'Alimentação');
    curationRepository.registerCategoryName(SAUDE_ID, 'Saúde');
    curationRepository.registerCategoryName(LOCAL_SERVICOS_ID, 'Serviços locais');
    curationRepository.registerCategoryName(LOCAL_SUB_ID, 'Açaí de tigela');
    curationRepository.registerAttribute(ATTR_WIFI_ID, {
      name: 'Wi-Fi',
      slug: 'wifi',
    });

    const ownerA = new User({
      id: OWNER_A_ID,
      email: OWNER_A_EMAIL,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: 'google-owner-a',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
    const ownerB = new User({
      id: OWNER_B_ID,
      email: OWNER_B_EMAIL,
      passwordHash: null,
      authProvider: 'GOOGLE',
      externalId: 'google-owner-b',
      role: 'ESTABLISHMENT_OWNER',
      mustChangePassword: false,
    });
    const franchisee = new User({
      id: FRANCHISEE_USER_ID,
      email: FRANCHISEE_EMAIL,
      passwordHash: '$2b$12$hashed',
      role: 'FRANCHISEE',
    });

    usersById.set(ownerA.id, ownerA);
    usersById.set(ownerB.id, ownerB);
    usersById.set(franchisee.id, franchisee);

    for (const [userId, name] of [
      [OWNER_A_ID, 'Owner A'],
      [OWNER_B_ID, 'Owner B'],
    ] as const) {
      ownersByUserId.set(
        userId,
        new EstablishmentOwner({
          userId,
          name,
          phone: '14999998888',
        }),
      );
    }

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
          transaction: vi.fn(
            async (callback: (tx: typeof drizzleTransaction) => Promise<void>) =>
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
      .useValue(
        new InMemoryCityRepository([
          new City({
            id: CITY_A,
            name: 'Campinas',
            stateCode: 'SP',
            slug: 'campinas-sp',
            country: 'Brasil',
            isActive: true,
          }),
          new City({
            id: CITY_B,
            name: 'Sorocaba',
            stateCode: 'SP',
            slug: 'sorocaba-sp',
            country: 'Brasil',
            isActive: true,
          }),
        ]),
      )
      .overrideProvider(EstablishmentRepository)
      .useValue(establishmentRepository)
      .overrideProvider(EstablishmentPhotoRepository)
      .useValue(new InMemoryEstablishmentPhotoRepository())
      .overrideProvider(CityTaxonomyRepository)
      .useValue(cityTaxonomyRepository)
      .overrideProvider(CurationRepository)
      .useValue(curationRepository)
      .overrideProvider(TaxonomyRepository)
      .useValue({
        findCategoryIdByLegacyEnum: vi.fn(),
        findEstablishmentSemanticSource: vi.fn(async () => null),
        findAttributeIdsBySlugs: vi.fn(async () => new Map()),
        findSynonymsForCategoryIds: vi.fn(async () => []),
      })
      .overrideProvider(SemanticIndexTriggerService)
      .useValue({ triggerIfSourceChanged: vi.fn(async () => undefined) })
      .overrideProvider(FranchiseeRepository)
      .useValue({
        findByUserId: vi.fn(async () =>
          new Franchisee({
            id: 'franchisee-1',
            userId: FRANCHISEE_USER_ID,
            name: 'Franqueado',
            phone: '11999999999',
            commissionRate: 10,
            isActive: true,
          }),
        ),
        listCitiesByFranchiseeId: vi.fn(async () => [
          { cityId: CITY_A, cityName: 'Campinas' },
          { cityId: CITY_B, cityName: 'Sorocaba' },
        ]),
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

  function ownerHeaders(
    ownerId = OWNER_A_ID,
    email = OWNER_A_EMAIL,
    cityId = CITY_A,
  ) {
    return {
      Authorization: `Bearer ${jwtService.sign({
        sub: ownerId,
        email,
        role: 'ESTABLISHMENT_OWNER',
      })}`,
      [CITY_CONTEXT_HEADER]: cityId,
    };
  }

  function franchiseeAuth() {
    return {
      Authorization: `Bearer ${jwtService.sign({
        sub: FRANCHISEE_USER_ID,
        email: FRANCHISEE_EMAIL,
        role: 'FRANCHISEE',
      })}`,
    };
  }

  async function createEstablishment(
    name: string,
    ownerId = OWNER_A_ID,
    email = OWNER_A_EMAIL,
    cityId = CITY_A,
  ): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/establishments')
      .set(ownerHeaders(ownerId, email, cityId))
      .send({ name })
      .expect(201);

    return response.body.establishment.id as string;
  }

  it('lists effective taxonomy options scoped to the establishment city', async () => {
    const establishmentId = await createEstablishment('Restaurante Centro');

    const response = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${establishmentId}/taxonomy`)
      .set(ownerHeaders())
      .expect(200);

    const categoryIds = response.body.categories.map(
      (row: { id: string }) => row.id,
    );

    expect(categoryIds).toContain(ALIMENTACAO_ID);
    expect(categoryIds).toContain(LOCAL_SERVICOS_ID);
    expect(categoryIds).toContain(LOCAL_SUB_ID);
    expect(categoryIds).not.toContain(SAUDE_ID);
    expect(categoryIds).not.toContain(CITY_B_LOCAL_ID);

    const wifiAttribute = response.body.attributes.find(
      (row: { id: string }) => row.id === ATTR_WIFI_ID,
    );
    expect(wifiAttribute?.categoryIds).toEqual(
      expect.arrayContaining([ALIMENTACAO_ID, LOCAL_SERVICOS_ID]),
    );
  });

  it('returns 403 when owner tries to read taxonomy for another owner establishment', async () => {
    const establishmentId = await createEstablishment('Salão A');

    await request(app.getHttpServer())
      .get(`/api/v1/establishments/${establishmentId}/taxonomy`)
      .set(ownerHeaders(OWNER_B_ID, OWNER_B_EMAIL))
      .expect(403)
      .expect((response) => {
        expect(response.body.reason).toBe(ESTABLISHMENT_FORBIDDEN_REASON);
      });
  });

  it('rejects category from another city and requires subcategory when root has children', async () => {
    const establishmentId = await createEstablishment('Lanchonete Centro');

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({ categoryId: CITY_B_LOCAL_ID })
      .expect(400)
      .expect((response) => {
        expect(response.body.reason).toBe(
          ESTABLISHMENT_CATEGORY_NOT_IN_CITY_REASON,
        );
      });

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({ categoryId: ALIMENTACAO_ID })
      .expect(400)
      .expect((response) => {
        expect(response.body.reason).toBe(
          ESTABLISHMENT_SUBCATEGORY_REQUIRED_REASON,
        );
      });
  });

  it('persists owner classification with subcategory and attributes', async () => {
    const establishmentId = await createEstablishment('Açaí Premium');

    const patchResponse = await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({
        categoryId: ALIMENTACAO_ID,
        subcategoryId: LOCAL_SUB_ID,
        attributeIds: [ATTR_WIFI_ID],
        address: {
          cep: '13000-000',
          street: 'Rua das Flores',
          number: '10',
          neighborhood: 'Centro',
        },
      })
      .expect(200);

    expect(patchResponse.body.establishment).toMatchObject({
      categoryId: ALIMENTACAO_ID,
      subcategoryId: LOCAL_SUB_ID,
      categorySource: 'OWNER',
      categoryName: 'Alimentação',
      subcategoryName: 'Açaí de tigela',
    });

    const getResponse = await request(app.getHttpServer())
      .get(`/api/v1/establishments/${establishmentId}`)
      .set(ownerHeaders())
      .expect(200);

    expect(getResponse.body.establishment).toMatchObject({
      categoryId: ALIMENTACAO_ID,
      subcategoryId: LOCAL_SUB_ID,
      categorySource: 'OWNER',
    });

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({ attributeIds: [] })
      .expect(200);
  });

  it('allows selecting a local root category without children in the city', async () => {
    const establishmentId = await createEstablishment('Serviços Express');

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({
        categoryId: LOCAL_SERVICOS_ID,
        attributeIds: [ATTR_LOCAL_A_ID],
      })
      .expect(200);

    expect(response.body.establishment).toMatchObject({
      categoryId: LOCAL_SERVICOS_ID,
      subcategoryId: null,
      categorySource: 'OWNER',
      categoryName: 'Serviços locais',
    });
  });

  it('rejects attributes not linked to the selected category', async () => {
    const establishmentId = await createEstablishment('Loja Sem Wi-Fi');

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({
        categoryId: ALIMENTACAO_ID,
        subcategoryId: LOCAL_SUB_ID,
        attributeIds: [ATTR_LOCAL_A_ID],
      })
      .expect(400)
      .expect((response) => {
        expect(response.body.reason).toBe(
          ESTABLISHMENT_ATTRIBUTE_NOT_ALLOWED_REASON,
        );
      });
  });

  it('keeps owner category when franchisee saves human curation', async () => {
    const establishmentId = await createEstablishment('Restaurante Protegido');

    await request(app.getHttpServer())
      .patch(`/api/v1/establishments/${establishmentId}/profile`)
      .set(ownerHeaders())
      .send({
        categoryId: ALIMENTACAO_ID,
        subcategoryId: LOCAL_SUB_ID,
      })
      .expect(200);

    curationRepository.seedEstablishment({
      id: establishmentId,
      name: 'Restaurante Protegido',
      slug: 'restaurante-protegido',
      cityId: CITY_A,
      cityName: 'Campinas',
      categoryId: LOCAL_SUB_ID,
      categorySource: 'OWNER',
      deletedAt: null,
    });

    await request(app.getHttpServer())
      .put(
        `/api/v1/franchisee/discovery/curation/establishments/${establishmentId}`,
      )
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        categoryId: SAUDE_ID,
        services: ['Consulta'],
        specialties: ['Clínica geral'],
        attributeIds: [ATTR_WIFI_ID],
      })
      .expect(200);

    const detail = await curationRepository.findCurationDetail(establishmentId);
    expect(detail?.categoryId).toBe(LOCAL_SUB_ID);
    expect(detail?.categorySource).toBe('OWNER');
  });
});
