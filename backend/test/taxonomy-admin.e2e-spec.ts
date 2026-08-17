import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { EnrichEstablishmentProfileUseCase } from '~/modules/discovery/application/enrich-establishment-profile.use-case';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_TAXONOMY_CYCLE_REASON,
  DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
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
const OWNER_USER_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_EMAIL = 'owner@example.com';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BELEZA_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BARBEARIA_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SAUDE_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const EST_LINKED_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EST_UNINDEXED_12_ID = '10101010-1010-4010-8010-101010101010';
const EST_NEVER_INDEXED_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const EST_CURATED_ID = '99999999-9999-4999-8999-999999999999';
const ATTR_WIFI_ID = '12121212-1212-4212-8212-121212121212';
const AGENT_ID = 'abababab-abab-4aba-8aba-abababababab';
const VERSION_ID = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';

class LinkedCurationRepository extends InMemoryCurationRepository {
  constructor(
    private readonly semanticIndexRepository: InMemorySemanticIndexRepository,
  ) {
    super();
  }

  override async markStaleByEstablishmentIds(ids: string[]): Promise<number> {
    const count = await super.markStaleByEstablishmentIds(ids);
    for (const id of ids) {
      await this.semanticIndexRepository.markStale(id);
    }
    return count;
  }

  override async markStaleByCategoryIds(
    categoryIds: string[],
    cityId?: string,
  ): Promise<number> {
    const count = await super.markStaleByCategoryIds(categoryIds, cityId);
    const ids = [...this['establishments'].values()]
      .filter(
        (row: {
          deletedAt: Date | null;
          categoryId: string | null;
          id: string;
          cityId: string;
        }) =>
          !row.deletedAt &&
          row.categoryId &&
          categoryIds.includes(row.categoryId) &&
          (cityId === undefined || row.cityId === cityId),
      )
      .map((row: { id: string }) => row.id);
    for (const id of ids) {
      await this.semanticIndexRepository.markStale(id);
    }
    return count;
  }

  override async markStaleByAttributeId(
    attributeId: string,
    cityId?: string,
  ): Promise<number> {
    const count = await super.markStaleByAttributeId(attributeId, cityId);
    return count;
  }
}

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

describe('Taxonomy admin (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let taxonomyAdminRepository: InMemoryTaxonomyAdminRepository;
  let curationRepository: LinkedCurationRepository;
  let semanticIndexRepository: InMemorySemanticIndexRepository;
  let enrichUseCase: EnrichEstablishmentProfileUseCase;

  beforeAll(async () => {
    taxonomyAdminRepository = new InMemoryTaxonomyAdminRepository();
    semanticIndexRepository = new InMemorySemanticIndexRepository();
    curationRepository = new LinkedCurationRepository(semanticIndexRepository);

    taxonomyAdminRepository.countEstablishmentsCallback = (categoryId) =>
      curationRepository.countEstablishmentsByCategoryIds([categoryId]);

    const beleza = taxonomyAdminRepository.seedCategory({
      id: BELEZA_ID,
      slug: 'beleza',
      name: 'Beleza',
      parentId: null,
      sortOrder: 1,
    });
    const barbearia = taxonomyAdminRepository.seedCategory({
      id: BARBEARIA_ID,
      slug: 'barbearia',
      name: 'Barbearia',
      parentId: BELEZA_ID,
      sortOrder: 1,
    });
    taxonomyAdminRepository.seedCategory({
      id: SAUDE_ID,
      slug: 'saude',
      name: 'Saúde',
      parentId: null,
      sortOrder: 2,
    });

    curationRepository.registerCategoryName(BELEZA_ID, beleza.name);
    curationRepository.registerCategoryName(BARBEARIA_ID, barbearia.name);
    curationRepository.registerCategoryName(SAUDE_ID, 'Saúde');

    curationRepository.seedEstablishment({
      id: EST_LINKED_ID,
      name: 'Barbearia Centro',
      slug: 'barbearia-centro',
      cityId: CITY_ID,
      cityName: 'Campinas',
      categoryId: BARBEARIA_ID,
      deletedAt: null,
    });
    curationRepository.seedEstablishment({
      id: EST_NEVER_INDEXED_ID,
      name: 'Salão Novo',
      slug: 'salao-novo',
      cityId: CITY_ID,
      cityName: 'Campinas',
      categoryId: BELEZA_ID,
      deletedAt: null,
    });
    curationRepository.seedEstablishment({
      id: EST_CURATED_ID,
      name: 'Estabelecimento Curado',
      slug: 'est-curado',
      cityId: CITY_ID,
      cityName: 'Campinas',
      categoryId: BARBEARIA_ID,
      deletedAt: null,
    });
    curationRepository.seedEstablishment({
      id: '88888888-8888-4888-8888-888888888888',
      name: 'Clínica Saúde',
      slug: 'clinica-saude',
      cityId: CITY_ID,
      cityName: 'Campinas',
      categoryId: SAUDE_ID,
      deletedAt: null,
    });

    curationRepository.seedProfile({
      establishmentId: EST_CURATED_ID,
      sourceHash: 'abc',
      services: ['Corte'],
      specialties: [],
      keywords: [],
      suggestedCategoryId: BARBEARIA_ID,
      confidence: 'LOW',
      source: 'AI',
      model: 'gpt-test',
      generatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    curationRepository.seedEmbedding(EST_CURATED_ID, 'INDEXED');

    const wifi = taxonomyAdminRepository.seedAttribute({
      id: ATTR_WIFI_ID,
      slug: 'wifi',
      name: 'Wi-Fi',
    });
    curationRepository.registerAttribute(ATTR_WIFI_ID, {
      name: wifi.name,
      slug: wifi.slug,
    });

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
                  const profile = curationRepository.getProfile(EST_CURATED_ID);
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
      .overrideProvider(CurationRepository)
      .useValue(curationRepository)
      .overrideProvider(SemanticIndexRepository)
      .useValue(semanticIndexRepository)
      .overrideProvider(TaxonomyRepository)
      .useValue({
        findEstablishmentSemanticSource: vi.fn(async (establishmentId: string) => {
          if (establishmentId !== EST_CURATED_ID) {
            return null;
          }

          return {
            establishmentId,
            cityId: 'city-campinas',
            name: 'Estabelecimento Curado',
            description: 'Descrição',
            neighborhood: 'Centro',
            cityName: 'Campinas',
            category: {
              categoryId: BELEZA_ID,
              categorySlug: 'beleza',
              categoryName: 'Beleza',
              subcategoryId: BARBEARIA_ID,
              subcategorySlug: 'barbearia',
              subcategoryName: 'Barbearia',
              legacyEnum: null,
            },
            attributeNames: [],
            synonyms: [],
          };
        }),
        findCategoryIdBySlug: vi.fn(async (slug: string) => {
          if (slug === 'barbearia') {
            return BARBEARIA_ID;
          }
          return null;
        }),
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
          if (email === SUPER_ADMIN_EMAIL) {
            return new User({
              id: SUPER_ADMIN_ID,
              email: SUPER_ADMIN_EMAIL,
              passwordHash: 'hash',
              role: 'SUPER_ADMIN',
            });
          }
          if (email === FRANCHISEE_EMAIL) {
            return new User({
              id: FRANCHISEE_USER_ID,
              email: FRANCHISEE_EMAIL,
              passwordHash: 'hash',
              role: 'FRANCHISEE',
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
        get: (key: string, defaultValue?: unknown) => defaultValue,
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
        listCitiesByFranchiseeId: vi.fn(async () => []),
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

  function token(
    role: 'SUPER_ADMIN' | 'FRANCHISEE' | 'ESTABLISHMENT_OWNER',
    userId: string,
    email: string,
  ) {
    return jwtService.sign({ sub: userId, email, role });
  }

  function adminAuth() {
    return {
      Authorization: `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`,
    };
  }

  it('1) creates a subcategory under Beleza', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/taxonomy/categories')
      .set(adminAuth())
      .send({
        parentId: BELEZA_ID,
        slug: 'estetica',
        name: 'Estética',
      })
      .expect(201);

    expect(response.body.category.parentId).toBe(BELEZA_ID);
    expect(response.body.staleCount).toBe(0);

    const list = await request(app.getHttpServer())
      .get('/api/v1/admin/discovery/taxonomy/categories')
      .set(adminAuth())
      .query({ search: 'estetica' })
      .expect(200);

    expect(list.body.data.some((item: { slug: string }) => item.slug === 'estetica')).toBe(
      true,
    );
  });

  it('2) rejects duplicate category slug case-insensitively', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/taxonomy/categories')
      .set(adminAuth())
      .send({
        slug: 'BELEZA',
        name: 'Beleza Duplicada',
      })
      .expect(409);

    expect(response.body.reason).toBe(DISCOVERY_TAXONOMY_SLUG_DUPLICATE_REASON);
  });

  it('3) rejects hierarchy cycle', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}`)
      .set(adminAuth())
      .send({
        parentId: BARBEARIA_ID,
        slug: 'beleza',
        name: 'Beleza',
      })
      .expect(409);

    expect(response.body.reason).toBe(DISCOVERY_TAXONOMY_CYCLE_REASON);
  });

  it('4) deactivates category without removing subcategories', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}/status`)
      .set(adminAuth())
      .send({ isActive: false })
      .expect(200);

    expect(response.body.category.isActive).toBe(false);

    const child = await taxonomyAdminRepository.findCategoryById(BARBEARIA_ID);
    expect(child?.parentId).toBe(BELEZA_ID);
  });

  it('5) blocks deleting category with linked establishments', async () => {
    const response = await request(app.getHttpServer())
      .delete(`/api/v1/admin/discovery/taxonomy/categories/${SAUDE_ID}`)
      .set(adminAuth())
      .expect(409);

    expect(response.body.reason).toBe(
      DISCOVERY_TAXONOMY_HAS_DEPENDENCIES_REASON,
    );
  });

  it('6) reconciles attribute category links exactly', async () => {
    await request(app.getHttpServer())
      .put(`/api/v1/admin/discovery/taxonomy/attributes/${ATTR_WIFI_ID}/categories`)
      .set(adminAuth())
      .send({ categoryIds: [BELEZA_ID, BARBEARIA_ID] })
      .expect(200);

    expect(taxonomyAdminRepository.getAttributeCategoryIds(ATTR_WIFI_ID).sort()).toEqual(
      [BARBEARIA_ID, BELEZA_ID].sort(),
    );

    await request(app.getHttpServer())
      .put(`/api/v1/admin/discovery/taxonomy/attributes/${ATTR_WIFI_ID}/categories`)
      .set(adminAuth())
      .send({ categoryIds: [BELEZA_ID] })
      .expect(200);

    expect(taxonomyAdminRepository.getAttributeCategoryIds(ATTR_WIFI_ID)).toEqual([
      BELEZA_ID,
    ]);
  });

  it('7) rejects duplicate synonym for same target', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/taxonomy/synonyms')
      .set(adminAuth())
      .send({
        kind: 'CATEGORY',
        targetId: BELEZA_ID,
        term: 'barbeiro',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/taxonomy/synonyms')
      .set(adminAuth())
      .send({
        kind: 'CATEGORY',
        targetId: BELEZA_ID,
        term: 'Barbeiro',
      })
      .expect(409);

    expect(response.body.reason).toBe(
      DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE_REASON,
    );
  });

  it('8) invalidates subtree when root category semantic fields change', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}/status`)
      .set(adminAuth())
      .send({ isActive: true })
      .expect(200);

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}`)
      .set(adminAuth())
      .send({
        parentId: null,
        slug: 'beleza',
        name: 'Beleza e Estética',
        sortOrder: 1,
      })
      .expect(200);

    expect(response.body.staleCount).toBe(3);
  });

  it('9) does not invalidate when only sort_order changes', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}`)
      .set(adminAuth())
      .send({
        parentId: null,
        slug: 'beleza',
        name: 'Beleza e Estética',
        sortOrder: 99,
      })
      .expect(200);

    expect(response.body.staleCount).toBe(0);
  });

  it('10) saves human curation with OWNER source and marks stale', async () => {
    const response = await request(app.getHttpServer())
      .put(`/api/v1/admin/discovery/curation/establishments/${EST_CURATED_ID}`)
      .set(adminAuth())
      .send({
        categoryId: BARBEARIA_ID,
        services: ['Corte premium'],
        specialties: ['Barba'],
        attributeIds: [ATTR_WIFI_ID],
      })
      .expect(200);

    expect(response.body.staleCount).toBe(1);

    const profile = curationRepository.getProfile(EST_CURATED_ID);
    expect(profile?.source).toBe('OWNER');
    expect(curationRepository.getEmbeddingStatus(EST_CURATED_ID)).toBe('STALE');
  });

  it('11) keeps OWNER profile when enrichment runs again (RF-13)', async () => {
    const result = await enrichUseCase.execute({
      establishmentId: EST_CURATED_ID,
    });

    expect(result.skippedOwnerProfile).toBe(true);

    const profile = curationRepository.getProfile(EST_CURATED_ID);
    expect(profile?.source).toBe('OWNER');
    expect(profile?.services).toEqual(['Corte premium']);
  });

  it('12) counts never-indexed establishments in staleCount and index status', async () => {
    const freshUnindexedId = '20202020-2020-4020-8020-202020202020';
    curationRepository.seedEstablishment({
      id: freshUnindexedId,
      name: 'Studio Sem Índice',
      slug: 'studio-sem-indice',
      cityId: CITY_ID,
      cityName: 'Campinas',
      categoryId: BELEZA_ID,
      deletedAt: null,
    });

    const before = await semanticIndexRepository.findIndexState(freshUnindexedId);
    expect(before).toBeNull();

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/discovery/taxonomy/categories/${BELEZA_ID}`)
      .set(adminAuth())
      .send({
        parentId: null,
        slug: 'beleza',
        name: 'Beleza Reindex Final',
        sortOrder: 1,
      })
      .expect(200);

    expect(response.body.staleCount).toBeGreaterThanOrEqual(1);

    const after = await semanticIndexRepository.findIndexState(freshUnindexedId);
    expect(after?.status).toBe('STALE');

    const status = await request(app.getHttpServer())
      .get('/api/v1/admin/discovery/index/status')
      .set(adminAuth())
      .expect(200);

    expect(status.body.STALE).toBeGreaterThanOrEqual(1);
  });

  it('13) returns resolved suggested subcategory in curation detail', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/admin/discovery/curation/establishments/${EST_CURATED_ID}`)
      .set(adminAuth())
      .expect(200);

    expect(response.body.detail.profile.suggestedCategoryId).toBe(BARBEARIA_ID);
    expect(response.body.detail.profile.suggestedCategoryName).toBe('Barbearia');
  });

  it('14) forbids franchisee and establishment owner on admin routes', async () => {
    const routes = [
      ['get', '/api/v1/admin/discovery/taxonomy/categories'],
      ['get', '/api/v1/admin/discovery/curation/establishments'],
    ];

    for (const [method, path] of routes) {
      await request(app.getHttpServer())
        [method as 'get'](path)
        .set(
          'Authorization',
          `Bearer ${token('FRANCHISEE', FRANCHISEE_USER_ID, FRANCHISEE_EMAIL)}`,
        )
        .expect(403);

      await request(app.getHttpServer())
        [method as 'get'](path)
        .set(
          'Authorization',
          `Bearer ${token('ESTABLISHMENT_OWNER', OWNER_USER_ID, OWNER_EMAIL)}`,
        )
        .expect(403);
    }
  });
});
