import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import { CityTaxonomyRepository } from '~/modules/discovery/domain/city-taxonomy-repository.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
  DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
  DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { TaxonomyAdminRepository } from '~/modules/discovery/domain/taxonomy-admin-repository.port';
import { TaxonomyRepository } from '~/modules/discovery/domain/taxonomy-repository.port';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';
import { InMemoryCityScopePort } from '~/testing/fakes/in-memory-city-scope.port';
import { InMemoryCityTaxonomyRepository } from '~/testing/fakes/in-memory-city-taxonomy.repository';
import { InMemoryCurationRepository } from '~/testing/fakes/in-memory-curation.repository';
import {
  FakeEmbeddingProvider,
  InMemorySemanticIndexRepository,
} from '~/testing/fakes/fake-embedding.provider';
import { InMemoryTaxonomyAdminRepository } from '~/testing/fakes/in-memory-taxonomy-admin.repository';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const OWNER_USER_ID = '77777777-7777-4777-8777-777777777777';
const OWNER_EMAIL = 'owner@example.com';
const CITY_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CITY_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CITY_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ALIMENTACAO_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SAUDE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EST_LINKED_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const EST_CITY_A_LOCAL_ID = '10101010-1010-4010-8010-101010101010';
const EST_CITY_B_ID = '20202020-2020-4020-8020-202020202020';
const GLOBAL_ATTR_ID = '33333333-3333-4333-8333-333333333333';
const LOCAL_ATTR_A_ID = '44444444-4444-4444-8444-444444444444';
const PADARIA_CATEGORY_ID = '55555555-5555-4555-8555-555555555555';
const AGENT_ID = 'abababab-abab-4aba-8aba-abababababab';
const VERSION_ID = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';

class FakeAiTextProvider extends AiTextProviderPort {
  async generate() {
    return {
      services: ['Corte'],
      specialties: ['Barba'],
      keywords: ['barbearia'],
      suggestedCategorySlug: 'barbearia',
      confidence: 'HIGH',
      attributeSlugs: [],
    };
  }
}

class FakeAiImageProvider extends AiImageProviderPort {
  async generate() {
    return [
      {
        bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        contentType: 'image/png',
      },
    ];
  }
}

describe('City taxonomy (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let cityScopePort: InMemoryCityScopePort;
  let cityTaxonomyRepository: InMemoryCityTaxonomyRepository;
  let curationRepository: InMemoryCurationRepository;
  let enrichUseCase: EnrichEstablishmentProfileUseCase;

  beforeAll(async () => {
    const taxonomyAdminRepository = new InMemoryTaxonomyAdminRepository();
    cityTaxonomyRepository = new InMemoryCityTaxonomyRepository(
      taxonomyAdminRepository,
    );
    cityScopePort = new InMemoryCityScopePort();
    curationRepository = new InMemoryCurationRepository();

    cityTaxonomyRepository.countEstablishmentsCallback = (categoryId, cityId) =>
      curationRepository.countEstablishmentsByCategoryIds([categoryId], cityId);

    taxonomyAdminRepository.countEstablishmentsCallback = (categoryId) =>
      curationRepository.countEstablishmentsByCategoryIds([categoryId]);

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
    cityTaxonomyRepository.seedGlobalCategory({
      id: PADARIA_CATEGORY_ID,
      slug: 'padaria',
      name: 'Padaria',
      parentId: null,
      sortOrder: 3,
    });
    cityTaxonomyRepository.seedGlobalAttribute({
      id: GLOBAL_ATTR_ID,
      slug: 'wifi',
      name: 'Wi-Fi',
    });
    cityTaxonomyRepository.seedLocalAttribute(CITY_A, {
      id: LOCAL_ATTR_A_ID,
      slug: 'estacionamento-local',
      name: 'Estacionamento local',
    });

    curationRepository.seedEstablishment({
      id: EST_LINKED_ID,
      name: 'Restaurante Centro',
      slug: 'restaurante-centro',
      cityId: CITY_A,
      cityName: 'Campinas',
      categoryId: ALIMENTACAO_ID,
      deletedAt: null,
    });

    cityScopePort.authorize(
      { userId: FRANCHISEE_USER_ID, role: 'FRANCHISEE' },
      [CITY_A, CITY_B],
    );
    cityScopePort.authorize(
      { userId: SUPER_ADMIN_ID, role: 'SUPER_ADMIN' },
      'ALL',
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {
          select: vi.fn().mockReturnValue({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockImplementation(async () => {
                  const profile = curationRepository.getProfile(EST_LINKED_ID);
                  if (profile?.source === 'OWNER') {
                    return [{ source: 'OWNER' }];
                  }
                  return [];
                }),
              }),
            }),
          }),
          insert: vi.fn().mockReturnValue({
            values: vi.fn().mockReturnValue({
              onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
            }),
          }),
        },
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideProvider(TaxonomyAdminRepository)
      .useValue(taxonomyAdminRepository)
      .overrideProvider(CityTaxonomyRepository)
      .useValue(cityTaxonomyRepository)
      .overrideProvider(CityScopePort)
      .useValue(cityScopePort)
      .overrideProvider(CurationRepository)
      .useValue(curationRepository)
      .overrideProvider(SemanticIndexRepository)
      .useValue(new InMemorySemanticIndexRepository())
      .overrideProvider(TaxonomyRepository)
      .useValue({
        findEstablishmentSemanticSource: vi.fn(async (establishmentId: string) => {
          if (establishmentId !== EST_LINKED_ID) {
            return null;
          }

          return {
            establishmentId,
            cityId: CITY_A,
            name: 'Restaurante Centro',
            description: 'Restaurante no centro',
            neighborhood: 'Centro',
            cityName: 'Campinas',
            category: {
              categoryId: ALIMENTACAO_ID,
              categorySlug: 'alimentacao',
              categoryName: 'Alimentação',
              subcategoryId: null,
              subcategorySlug: null,
              subcategoryName: null,
              legacyEnum: null,
            },
            attributeNames: [],
            synonyms: [],
          };
        }),
        findCategoryIdBySlug: vi.fn(),
        findAttributeIdsBySlugs: vi.fn(async () => new Map()),
        findCategoryIdByLegacyEnum: vi.fn(),
        findSynonymsForCategoryIds: vi.fn(async () => []),
      })
      .overrideProvider(PasswordHasher)
      .useValue({ compare: vi.fn(), hash: vi.fn() })
      .overrideProvider(LoginLockService)
      .useValue({
        isLocked: vi.fn().mockResolvedValue(false),
        recordFailure: vi.fn(),
        clearFailures: vi.fn(),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(AiEmbeddingProviderPort)
      .useClass(FakeEmbeddingProvider)
      .overrideProvider(AiTextProviderPort)
      .useClass(FakeAiTextProvider)
      .overrideProvider(AiImageProviderPort)
      .useClass(FakeAiImageProvider)
      .overrideProvider(UserRepository)
      .useValue({
        findByEmail: vi.fn(async (email: string) => {
          if (email === FRANCHISEE_EMAIL) {
            return new User({
              id: FRANCHISEE_USER_ID,
              email: FRANCHISEE_EMAIL,
              passwordHash: 'hash',
              role: 'FRANCHISEE',
            });
          }
          if (email === SUPER_ADMIN_EMAIL) {
            return new User({
              id: SUPER_ADMIN_ID,
              email: SUPER_ADMIN_EMAIL,
              passwordHash: 'hash',
              role: 'SUPER_ADMIN',
            });
          }
          if (email === OWNER_EMAIL) {
            return new User({
              id: OWNER_USER_ID,
              email: OWNER_EMAIL,
              passwordHash: 'hash',
              role: 'ESTABLISHMENT_OWNER',
            });
          }
          return null;
        }),
        findById: vi.fn(),
        save: vi.fn(),
      })
      .overrideProvider(ConfigService)
      .useValue({
        get: (_key: string, defaultValue?: unknown) => defaultValue,
        getOrThrow: (key: string) => key,
      })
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
      .overrideProvider(MarketingAgentRepository)
      .useValue({
        findByKey: vi.fn(async () => ({
          id: AGENT_ID,
          key: 'POST_FEED',
          displayName: 'Post Feed',
          description: 'desc',
          icon: 'image',
          sortOrder: 1,
          isActive: true,
          activeVersionId: VERSION_ID,
        })),
        listActive: vi.fn(async () => []),
      })
      .overrideProvider(MarketingAgentVersionRepository)
      .useValue({
        findActiveByAgentId: vi.fn(async () => ({
          id: VERSION_ID,
          agentId: AGENT_ID,
          version: 1,
          instructions: 'Create feed posts',
          interviewPolicy: {
            requiredSlots: ['objetivo'],
            maxQuestions: 2,
            conductionInstructions: 'Ask one question at a time',
          },
          outputSchema: { maxVariations: 1 },
          isActive: true,
        })),
      })
      .overrideProvider(MarketingGlobalInstructionRepository)
      .useValue({ findActive: vi.fn(async () => null) })
      .overrideProvider(MarketingBrandProfileRepository)
      .useValue({ findByFranchiseeId: vi.fn(async () => null) })
      .overrideProvider(MarketingOnboardingSessionRepository)
      .useValue({
        create: vi.fn(),
        update: vi.fn(),
        findById: vi.fn(),
      })
      .overrideProvider(MarketingQuotaRepository)
      .useValue({
        getCurrentCount: vi.fn(async () => 0),
        increment: vi.fn(async () => 1),
        findByFranchiseeIdAndMonth: vi.fn(async () => null),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
    enrichUseCase = moduleRef.get(EnrichEstablishmentProfileUseCase);
  });

  afterAll(async () => {
    await app.close();
  });

  function franchiseeAuth() {
    return {
      Authorization: `Bearer ${jwtService.sign({
        sub: FRANCHISEE_USER_ID,
        email: FRANCHISEE_EMAIL,
        role: 'FRANCHISEE',
      })}`,
    };
  }

  function superAdminAuth() {
    return {
      Authorization: `Bearer ${jwtService.sign({
        sub: SUPER_ADMIN_ID,
        email: SUPER_ADMIN_EMAIL,
        role: 'SUPER_ADMIN',
      })}`,
    };
  }

  function ownerAuth() {
    return {
      Authorization: `Bearer ${jwtService.sign({
        sub: OWNER_USER_ID,
        email: OWNER_EMAIL,
        role: 'ESTABLISHMENT_OWNER',
      })}`,
    };
  }

  async function listEffectiveSlugs(cityId: string) {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/taxonomy/categories')
      .query({ cityId, page: 1, limit: 100 })
      .set(franchiseeAuth())
      .expect(200);

    return response.body.data.map((row: { slug: string }) => row.slug);
  }

  it('1) creates a local category under a global parent in city A', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/categories')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        parentId: ALIMENTACAO_ID,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela',
      })
      .expect(201);

    expect(response.body.category).toMatchObject({
      slug: 'acai-de-tigela',
      scope: 'LOCAL',
      cityId: CITY_A,
    });
    expect(response.body.staleCount).toBe(0);

    const slugs = await listEffectiveSlugs(CITY_A);
    expect(slugs).toContain('acai-de-tigela');
  });

  it('2) does not list city A local category in city B', async () => {
    const slugs = await listEffectiveSlugs(CITY_B);
    expect(slugs).not.toContain('acai-de-tigela');
  });

  it('3) rejects duplicate local slug in the same city but allows it in another city', async () => {
    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/categories')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        parentId: ALIMENTACAO_ID,
        slug: 'acai-de-tigela',
        name: 'Outro açaí',
      })
      .expect(409);

    expect(duplicate.body.reason).toBe(
      DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON,
    );

    const otherCity = await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/categories')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_B,
        parentId: ALIMENTACAO_ID,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela B',
      })
      .expect(201);

    expect(otherCity.body.category.cityId).toBe(CITY_B);
  });

  it('4) deactivates a global category only in city A', async () => {
    const deactivated = await request(app.getHttpServer())
      .put(`/api/v1/franchisee/discovery/taxonomy/categories/${SAUDE_ID}/activation`)
      .set(franchiseeAuth())
      .send({ cityId: CITY_A, isActive: false })
      .expect(200);

    expect(deactivated.body.category.activeInCity).toBe(false);

    const slugsA = await listEffectiveSlugs(CITY_A);
    expect(slugsA).not.toContain('saude');

    const slugsB = await listEffectiveSlugs(CITY_B);
    expect(slugsB).toContain('saude');

    const globalRow = await cityTaxonomyRepository.findScopedCategory(
      SAUDE_ID,
      CITY_B,
    );
    expect(globalRow?.scope).toBe('GLOBAL');
    expect(globalRow?.isActive).toBe(true);
  });

  it('5) rejects PATCH on a global category', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/franchisee/discovery/taxonomy/categories/${ALIMENTACAO_ID}`)
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        slug: 'alimentacao',
        name: 'Alimentação editada',
      })
      .expect(409);

    expect(response.body.reason).toBe(
      DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
    );
  });

  it('6) rejects local category with parent from another city', async () => {
    const parentInB = cityTaxonomyRepository.seedLocalCategory(CITY_B, {
      slug: 'lanchonete-local-b',
      name: 'Lanchonete local B',
      parentId: ALIMENTACAO_ID,
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/categories')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        parentId: parentInB.id,
        slug: 'filha-invalida',
        name: 'Filha inválida',
      })
      .expect(409);

    expect(response.body.reason).toBe(DISCOVERY_TAXONOMY_CROSS_CITY_REASON);
  });

  it('7) rejects cityId outside franchisee scope', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/taxonomy/categories')
      .query({ cityId: CITY_C, page: 1, limit: 20 })
      .set(franchiseeAuth())
      .expect(403);

    expect(response.body.reason).toBe(DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON);
  });

  it('8) blocks deactivating a global category with establishments in that city', async () => {
    const response = await request(app.getHttpServer())
      .put(
        `/api/v1/franchisee/discovery/taxonomy/categories/${ALIMENTACAO_ID}/activation`,
      )
      .set(franchiseeAuth())
      .send({ cityId: CITY_A, isActive: false })
      .expect(409);

    expect(response.body.reason).toBe(
      DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
    );
  });

  it('9) rejects duplicate local synonym in the same city and allows it in another city', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/synonyms')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        kind: 'CATEGORY',
        targetId: PADARIA_CATEGORY_ID,
        term: 'padoca',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/synonyms')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        kind: 'CATEGORY',
        targetId: PADARIA_CATEGORY_ID,
        term: 'Padoca',
      })
      .expect(409)
      .expect((res) => {
        expect(res.body.reason).toBe(DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON);
      });

    await request(app.getHttpServer())
      .post('/api/v1/franchisee/discovery/taxonomy/synonyms')
      .set(franchiseeAuth())
      .send({
        cityId: CITY_B,
        kind: 'CATEGORY',
        targetId: PADARIA_CATEGORY_ID,
        term: 'Padoca',
      })
      .expect(201);
  });

  it('10) scopes staleCount to city A when editing a local category', async () => {
    const categories = await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/taxonomy/categories')
      .query({ cityId: CITY_A, page: 1, limit: 100 })
      .set(franchiseeAuth())
      .expect(200);

    const localCategory = categories.body.data.find(
      (row: { slug: string }) => row.slug === 'acai-de-tigela',
    );
    expect(localCategory).toBeDefined();

    curationRepository.seedEstablishment({
      id: EST_CITY_A_LOCAL_ID,
      name: 'Açaí House',
      slug: 'acai-house',
      cityId: CITY_A,
      cityName: 'Campinas',
      categoryId: localCategory.id,
      deletedAt: null,
    });
    curationRepository.seedEmbedding(EST_CITY_A_LOCAL_ID, 'INDEXED');

    curationRepository.seedEstablishment({
      id: EST_CITY_B_ID,
      name: 'Restaurante Sorocaba',
      slug: 'restaurante-sorocaba',
      cityId: CITY_B,
      cityName: 'Sorocaba',
      categoryId: ALIMENTACAO_ID,
      deletedAt: null,
    });
    curationRepository.seedEmbedding(EST_CITY_B_ID, 'INDEXED');

    const response = await request(app.getHttpServer())
      .patch(
        `/api/v1/franchisee/discovery/taxonomy/categories/${localCategory.id}`,
      )
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        parentId: ALIMENTACAO_ID,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela premium',
      })
      .expect(200);

    expect(response.body.staleCount).toBe(1);
    expect(curationRepository.getEmbeddingStatus(EST_CITY_A_LOCAL_ID)).toBe(
      'STALE',
    );
    expect(curationRepository.getEmbeddingStatus(EST_CITY_B_ID)).toBe(
      'INDEXED',
    );
  });

  it('11) does not invalidate when only sort_order changes', async () => {
    const categories = await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/taxonomy/categories')
      .query({ cityId: CITY_A, page: 1, limit: 100 })
      .set(franchiseeAuth())
      .expect(200);

    const localCategory = categories.body.data.find(
      (row: { slug: string }) => row.slug === 'acai-de-tigela',
    );
    expect(localCategory).toBeDefined();

    const response = await request(app.getHttpServer())
      .patch(
        `/api/v1/franchisee/discovery/taxonomy/categories/${localCategory.id}`,
      )
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        parentId: ALIMENTACAO_ID,
        slug: 'acai-de-tigela',
        name: 'Açaí de tigela premium',
        sortOrder: 42,
      })
      .expect(200);

    expect(response.body.staleCount).toBe(0);
  });

  it('12) saves human curation with OWNER source and skips AI re-enrichment', async () => {
    curationRepository.seedProfile({
      establishmentId: EST_LINKED_ID,
      sourceHash: 'seed-hash',
      services: ['Almoço'],
      specialties: ['Executivo'],
      keywords: ['restaurante'],
      suggestedCategoryId: ALIMENTACAO_ID,
      confidence: 'MEDIUM',
      source: 'AI',
      model: 'fake',
      generatedAt: new Date(),
    });
    curationRepository.seedEmbedding(EST_LINKED_ID, 'INDEXED');

    const response = await request(app.getHttpServer())
      .put(`/api/v1/franchisee/discovery/curation/establishments/${EST_LINKED_ID}`)
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        categoryId: ALIMENTACAO_ID,
        services: ['Almoço executivo'],
        specialties: ['Self-service'],
        attributeIds: [GLOBAL_ATTR_ID],
      })
      .expect(200);

    expect(response.body.staleCount).toBe(1);
    expect(curationRepository.getProfile(EST_LINKED_ID)?.source).toBe('OWNER');
    expect(curationRepository.getEmbeddingStatus(EST_LINKED_ID)).toBe('STALE');

    const enrichResult = await enrichUseCase.execute({
      establishmentId: EST_LINKED_ID,
    });

    expect(enrichResult.skippedOwnerProfile).toBe(true);
    expect(curationRepository.getProfile(EST_LINKED_ID)?.services).toEqual([
      'Almoço executivo',
    ]);
  });

  it('13) does not list city B establishments in city A curation', async () => {
    curationRepository.seedEstablishment({
      id: EST_CITY_B_ID,
      name: 'Bar Sorocaba',
      slug: 'bar-sorocaba',
      cityId: CITY_B,
      cityName: 'Sorocaba',
      categoryId: ALIMENTACAO_ID,
      deletedAt: null,
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/curation/establishments')
      .query({ cityId: CITY_A, page: 1, limit: 100 })
      .set(franchiseeAuth())
      .expect(200);

    const ids = response.body.data.map(
      (row: { establishmentId: string }) => row.establishmentId,
    );
    expect(ids).toContain(EST_LINKED_ID);
    expect(ids).not.toContain(EST_CITY_B_ID);
  });

  it('14) forbids establishment owner on franchisee taxonomy and allows super admin on city taxonomy', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/franchisee/discovery/taxonomy/categories')
      .query({ cityId: CITY_A, page: 1, limit: 20 })
      .set(ownerAuth())
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/admin/discovery/cities/${CITY_A}/taxonomy/categories`)
      .query({ page: 1, limit: 20 })
      .set(superAdminAuth())
      .expect(200);
  });

  it('15) keeps global admin taxonomy routes working', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/discovery/taxonomy/categories')
      .query({ page: 1, limit: 20 })
      .set(superAdminAuth())
      .expect(200);

    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThan(0);
  });

  it('rejects global-to-global attribute category link and allows mixed-scope link', async () => {
    await request(app.getHttpServer())
      .put(
        `/api/v1/franchisee/discovery/taxonomy/attributes/${GLOBAL_ATTR_ID}/categories`,
      )
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        categoryIds: [ALIMENTACAO_ID],
      })
      .expect(409)
      .expect((res) => {
        expect(res.body.reason).toBe(DISCOVERY_TAXONOMY_LINK_SCOPE_REASON);
      });

    const response = await request(app.getHttpServer())
      .put(
        `/api/v1/franchisee/discovery/taxonomy/attributes/${LOCAL_ATTR_A_ID}/categories`,
      )
      .set(franchiseeAuth())
      .send({
        cityId: CITY_A,
        categoryIds: [ALIMENTACAO_ID],
      })
      .expect(200);

    expect(response.body.staleCount).toBe(0);
  });
});
