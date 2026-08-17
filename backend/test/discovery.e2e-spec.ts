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
import { DISCOVERY_NO_RELEVANT_RESULTS_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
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
import {
  FakeEmbeddingProvider,
  InMemorySemanticIndexRepository,
  textToEmbeddingVector,
} from '~/testing/fakes/fake-embedding.provider';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BARBER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BARBER_INACTIVE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const RESTAURANT_A_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const RESTAURANT_B_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const AGENT_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const VERSION_ID = '99999999-9999-4999-8999-999999999999';

const BARBER_TEXT = 'barbearia corte cabelo barba';
const RESTAURANT_TEXT = 'restaurante jantar comida almoco';

class FakeAiTextProvider extends AiTextProviderPort {
  async generate(input: {
    directInstruction: string | null;
  }) {
    if (input.directInstruction?.includes('knownContext')) {
      return {
        slot: 'objetivo',
        question: 'Qual o objetivo do post?',
        options: ['Promoção', 'Branding'],
        allowOther: true,
        isLastQuestion: false,
      };
    }

    return {
      agent: 'POST_FEED',
      variations: [
        {
          caption: 'Legenda gerada',
          hashtags: ['#guia'],
          cta: 'Confira',
          imagePrompt: 'Imagem promocional',
          aspectRatio: '1:1' as const,
        },
      ],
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

describe('Discovery admin (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let semanticIndexRepository: InMemorySemanticIndexRepository;

  beforeAll(async () => {
    semanticIndexRepository = new InMemorySemanticIndexRepository();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({ db: {}, onModuleInit: vi.fn(), onModuleDestroy: vi.fn() })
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
      .overrideProvider(SemanticIndexRepository)
      .useValue(semanticIndexRepository)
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

          return null;
        }),
        findById: vi.fn(),
        save: vi.fn(),
      })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string, defaultValue?: unknown) => {
          const overrides: Record<string, unknown> = {
            SEMANTIC_SEARCH_MIN_SIMILARITY: 0.5,
            SEMANTIC_SEARCH_CANDIDATE_LIMIT: 50,
            SEMANTIC_SEARCH_WEIGHT_SIMILARITY: 0.5,
            SEMANTIC_SEARCH_WEIGHT_RATING: 0.2,
            SEMANTIC_SEARCH_WEIGHT_PROXIMITY: 0.2,
            SEMANTIC_SEARCH_WEIGHT_OPEN_NOW: 0.1,
            BILLING_VITRINE_GATE_ENABLED: false,
            MARKETING_MONTHLY_QUOTA: 200,
          };

          return key in overrides ? overrides[key] : defaultValue;
        },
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
      .useValue({
        findByFranchiseeId: vi.fn(async () => ({
          id: 'profile-1',
          franchiseeId: 'franchisee-1',
          palette: { colors: ['#000000'] },
          brandName: 'Marca',
        })),
      })
      .overrideProvider(MarketingOnboardingSessionRepository)
      .useValue({
        create: vi.fn(async () => ({
          id: 'session-1',
          franchiseeId: 'franchisee-1',
          agentId: AGENT_ID,
          agentVersionId: VERSION_ID,
          campaignId: null,
          answers: [],
          pendingQuestion: null,
          directInstruction: null,
          status: 'IN_PROGRESS' as const,
        })),
        update: vi.fn(),
        findById: vi.fn(),
      })
      .overrideProvider(MarketingQuotaRepository)
      .useValue({
        getCurrentCount: vi.fn(async () => 0),
        increment: vi.fn(async () => 1),
        findByFranchiseeIdAndMonth: vi.fn(async () => ({
          franchiseeId: 'franchisee-1',
          yearMonth: '2026-08',
          count: 0,
        })),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);

    semanticIndexRepository.seedEstablishment({
      establishmentId: BARBER_ID,
      cityId: CITY_ID,
      name: 'Barbearia do Centro',
      slug: 'barbearia-centro',
      neighborhood: 'Centro',
      similarity: 0,
      lat: -22.905,
      lng: -47.06,
      averageRating: 4.5,
      businessHours: {
        sunday: { closed: true },
        monday: { intervals: [{ open: '09:00', close: '18:00' }] },
      },
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(BARBER_TEXT),
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: BARBER_INACTIVE_ID,
      cityId: CITY_ID,
      name: 'Barbearia Inativa',
      slug: 'barbearia-inativa',
      neighborhood: 'Jardim',
      similarity: 0,
      lat: -22.906,
      lng: -47.061,
      averageRating: 4.9,
      businessHours: null,
      isComplete: true,
      isActive: false,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(BARBER_TEXT),
    });

    const restaurantVector = textToEmbeddingVector(RESTAURANT_TEXT);
    semanticIndexRepository.seedEstablishment({
      establishmentId: RESTAURANT_A_ID,
      cityId: CITY_ID,
      name: 'Restaurante A',
      slug: 'restaurante-a',
      neighborhood: 'Vila Nova',
      similarity: 0,
      lat: -22.91,
      lng: -47.07,
      averageRating: 3,
      businessHours: {
        sunday: { intervals: [{ open: '11:00', close: '22:00' }] },
      },
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: restaurantVector,
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: RESTAURANT_B_ID,
      cityId: CITY_ID,
      name: 'Restaurante B',
      slug: 'restaurante-b',
      neighborhood: 'Centro',
      similarity: 0,
      lat: -22.9055,
      lng: -47.0605,
      averageRating: 4.8,
      businessHours: {
        sunday: { intervals: [{ open: '11:00', close: '22:00' }] },
      },
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: restaurantVector,
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: 'pending-1',
      cityId: CITY_ID,
      name: 'Pending Place',
      slug: 'pending-place',
      neighborhood: null,
      similarity: 0,
      lat: null,
      lng: null,
      averageRating: null,
      businessHours: null,
      isComplete: false,
      isActive: true,
      status: 'PENDING',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector('pending'),
    });
  });

  afterAll(async () => {
    await app.close();
  });

  function token(role: 'SUPER_ADMIN' | 'FRANCHISEE', userId: string, email: string) {
    return jwtService.sign({ sub: userId, email, role });
  }

  it('1) returns ranked barber for hair-cut query', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        cityId: CITY_ID,
        query: 'corte cabelo barbearia',
        limit: 5,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.items.length).toBeGreaterThan(0);

    const barber = response.body.items.find(
      (item: { establishmentId: string }) => item.establishmentId === BARBER_ID,
    );
    expect(barber).toBeDefined();
    expect(barber.neighborhood).toBe('Centro');
    expect(barber.similarity).toBeGreaterThan(0);
    expect(barber.score).toBeGreaterThan(0);
    expect(barber.signals).toBeDefined();
  });

  it('2) returns empty list with NO_RELEVANT_RESULTS below threshold', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        cityId: CITY_ID,
        query: 'zzxxqqwwee telescopio quantico',
        limit: 5,
      })
      .expect(200);

    expect(response.body.items).toEqual([]);
    expect(response.body.reason).toBe(DISCOVERY_NO_RELEVANT_RESULTS_REASON);
  });

  it('3) excludes indexed but inactive establishment', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        cityId: CITY_ID,
        query: 'corte cabelo barbearia',
        limit: 10,
      })
      .expect(200);

    const ids = response.body.items.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    expect(ids).not.toContain(BARBER_INACTIVE_ID);
  });

  it('4) excludes closed candidate when openNow filter is set', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-16T15:00:00.000Z'));

    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        cityId: CITY_ID,
        query: 'corte cabelo barbearia',
        filters: { openNow: true },
      })
      .expect(200);

    const ids = response.body.items.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    expect(ids).not.toContain(BARBER_ID);

    vi.useRealTimers();
  });

  it('5) ranks higher-rated closer restaurant before lower-rated distant one', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        cityId: CITY_ID,
        query: 'restaurante jantar comida',
        filters: {
          origin: { lat: -22.9055, lng: -47.0605, radiusMeters: 5000 },
        },
      })
      .expect(200);

    const indexA = response.body.items.findIndex(
      (item: { establishmentId: string }) => item.establishmentId === RESTAURANT_A_ID,
    );
    const indexB = response.body.items.findIndex(
      (item: { establishmentId: string }) => item.establishmentId === RESTAURANT_B_ID,
    );

    expect(indexB).toBeGreaterThanOrEqual(0);
    expect(indexA).toBeGreaterThanOrEqual(0);
    expect(indexB).toBeLessThan(indexA);
  });

  it('6) returns 403 for franchisee role', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/discovery/search')
      .set(
        'Authorization',
        `Bearer ${token('FRANCHISEE', FRANCHISEE_USER_ID, FRANCHISEE_EMAIL)}`,
      )
      .send({
        cityId: CITY_ID,
        query: 'corte cabelo barbearia',
      })
      .expect(403);

    expect(response.body.reason).toBe('FORBIDDEN');
  });

  it('7) reports index status counts', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/discovery/index/status')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .expect(200);

    expect(response.body.INDEXED).toBeGreaterThanOrEqual(3);
    expect(response.body.PENDING).toBeGreaterThanOrEqual(1);
  });

  it('8) marketing onboarding still works with core AI ports', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/marketing/sessions')
      .set(
        'Authorization',
        `Bearer ${token('FRANCHISEE', FRANCHISEE_USER_ID, FRANCHISEE_EMAIL)}`,
      )
      .send({ agentKey: 'POST_FEED' })
      .expect(201);

    expect(response.body.sessionId).toBe('session-1');
    expect(response.body.question?.slot).toBe('objetivo');
  });
});
