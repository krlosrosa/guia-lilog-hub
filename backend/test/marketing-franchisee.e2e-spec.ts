import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { MarketingImageGenJobEnqueuer } from '~/core/queue/marketing-image-gen-job.enqueuer';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { AsaasProvider } from '~/modules/billing/application/gateways/providers/asaas.provider.abstract';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import { AiTextProviderPort } from '~/core/ai/ai-text.provider.abstract';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import { MarketingBrandProfileRepository } from '~/modules/marketing/domain/marketing-brand-profile-repository.port';
import { MarketingCampaignRepository } from '~/modules/marketing/domain/marketing-campaign-repository.port';
import { MarketingGlobalInstructionRepository } from '~/modules/marketing/domain/marketing-global-instruction-repository.port';
import { MarketingOnboardingSessionRepository } from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import { MarketingPostImageRepository } from '~/modules/marketing/domain/marketing-post-image-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import { MarketingPostVersionRepository } from '~/modules/marketing/domain/marketing-post-version-repository.port';
import { MarketingQuotaRepository } from '~/modules/marketing/domain/marketing-quota-repository.port';

const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_ID = '33333333-3333-4333-8333-333333333333';
const AGENT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const VERSION_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SESSION_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CAMPAIGN_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const POST_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

class FakeAiTextProvider extends AiTextProviderPort {
  async generate<TSchema>(input: {
    systemPrompt: string;
    briefing: Array<{ slot: string; question: string; value: string }>;
    directInstruction: string | null;
    outputSchema: TSchema;
  }) {
    if (input.directInstruction?.includes('knownContext')) {
      return {
        slot: 'objetivo',
        question: 'Qual o objetivo do post?',
        options: ['Promoção', 'Branding', 'Engajamento'],
        allowOther: true,
        isLastQuestion: false,
      };
    }

    return {
      agent: 'POST_FEED',
      variations: [
        {
          caption: 'Legenda gerada para teste',
          hashtags: ['#guia', '#marketing'],
          cta: 'Confira agora',
          imagePrompt: 'Imagem promocional colorida',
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
        bytes: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
        ]),
        contentType: 'image/png',
      },
    ];
  }
}

describe('Marketing franchisee (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const sessions = new Map<string, {
    id: string;
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
    campaignId: string | null;
    answers: Array<{ slot: string; question: string; value: string }>;
    directInstruction: string | null;
    status: 'IN_PROGRESS' | 'READY' | 'CONFIRMED' | 'ABANDONED';
  }>();

  const brandProfiles = new Map<string, {
    id: string;
    franchiseeId: string;
    palette: { colors: string[] };
    brandName: string | null;
  }>();

  const campaigns = new Map<string, {
    id: string;
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
    title: string;
    concept: string | null;
    status: 'DRAFT' | 'GENERATED';
    createdAt: Date;
    deletedAt: Date | null;
  }>();

  const posts = new Map<string, {
    id: string;
    campaignId: string;
    franchiseeId: string;
    type: 'FEED' | 'STORIES' | 'REELS';
    payload: Record<string, unknown>;
    imageStatus: 'PENDING' | 'READY' | 'FAILED';
    createdAt: Date;
    deletedAt: Date | null;
  }>();

  const postVersions: Array<{
    postId: string;
    version: number;
    payload: Record<string, unknown>;
  }> = [];

  let quotaCount = 0;

  beforeAll(async () => {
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
        findByEmail: vi.fn(),
        findById: vi.fn(async (id: string) =>
          id === FRANCHISEE_USER_ID
            ? new User({
                id: FRANCHISEE_USER_ID,
                email: 'franqueado@example.com',
                passwordHash: 'hash',
                role: 'FRANCHISEE',
                mustChangePassword: false,
              })
            : null,
        ),
        save: vi.fn(),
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
      .overrideProvider(AsaasProvider)
      .useValue({})
      .overrideProvider(SplitSyncJobEnqueuer)
      .useValue({ enqueueForCities: vi.fn() })
      .overrideProvider(AiTextProviderPort)
      .useClass(FakeAiTextProvider)
      .overrideProvider(AiImageProviderPort)
      .useClass(FakeAiImageProvider)
      .overrideProvider(FranchiseeRepository)
      .useValue({
        findByUserId: vi.fn(async () =>
          new Franchisee({
            id: FRANCHISEE_ID,
            userId: FRANCHISEE_USER_ID,
            name: 'Franqueado Teste',
            phone: '11999999999',
            commissionRate: 10,
            isActive: true,
          }),
        ),
        listCitiesByFranchiseeId: vi.fn(async () => [
          {
            cityId: 'city-1',
            name: 'Campinas',
            stateCode: 'SP',
            slug: 'campinas',
            isActive: true,
          },
        ]),
      })
      .overrideProvider(MarketingAgentRepository)
      .useValue({
        listActive: vi.fn(async () => [
          {
            id: AGENT_ID,
            key: 'POST_FEED',
            displayName: 'Post para o feed',
            description: 'Legenda + hashtags',
            icon: 'image',
            sortOrder: 1,
          },
        ]),
        findByKey: vi.fn(async () => ({
          id: AGENT_ID,
          key: 'POST_FEED',
          displayName: 'Post para o feed',
          description: 'Legenda + hashtags',
          icon: 'image',
          sortOrder: 1,
          isActive: true,
          activeVersionId: VERSION_ID,
        })),
        findById: vi.fn(async () => ({
          id: AGENT_ID,
          key: 'POST_FEED',
          displayName: 'Post para o feed',
          description: 'Legenda + hashtags',
          icon: 'image',
          sortOrder: 1,
          isActive: true,
          activeVersionId: VERSION_ID,
        })),
      })
      .overrideProvider(MarketingAgentVersionRepository)
      .useValue({
        findActiveByAgentId: vi.fn(async () => ({
          id: VERSION_ID,
          agentId: AGENT_ID,
          version: 1,
          instructions: 'Create feed posts',
          interviewPolicy: {
            requiredSlots: ['objetivo', 'publico'],
            maxQuestions: 4,
            conductionInstructions: 'Ask one question at a time',
          },
          outputSchema: { maxVariations: 3 },
          isActive: true,
        })),
        findById: vi.fn(async () => ({
          id: VERSION_ID,
          agentId: AGENT_ID,
          version: 1,
          instructions: 'Create feed posts',
          interviewPolicy: {
            requiredSlots: ['objetivo', 'publico'],
            maxQuestions: 4,
            conductionInstructions: 'Ask one question at a time',
          },
          outputSchema: { maxVariations: 3 },
          isActive: true,
        })),
      })
      .overrideProvider(MarketingGlobalInstructionRepository)
      .useValue({
        findActive: vi.fn(async () => ({
          id: 'global-1',
          version: 1,
          content: 'Global marketing instructions',
          isActive: true,
        })),
      })
      .overrideProvider(MarketingBrandProfileRepository)
      .useValue({
        findByFranchiseeId: vi.fn(async (franchiseeId: string) =>
          brandProfiles.get(franchiseeId) ?? null,
        ),
        upsert: vi.fn(async (input) => {
          const profile = {
            id: 'profile-1',
            franchiseeId: input.franchiseeId,
            palette: input.palette,
            brandName: input.brandName,
          };
          brandProfiles.set(input.franchiseeId, profile);
          return profile;
        }),
      })
      .overrideProvider(MarketingOnboardingSessionRepository)
      .useValue({
        findById: vi.fn(async (id: string) => sessions.get(id) ?? null),
        create: vi.fn(async (input) => {
          const session = {
            id: SESSION_ID,
            franchiseeId: input.franchiseeId,
            agentId: input.agentId,
            agentVersionId: input.agentVersionId,
            campaignId: null,
            answers: [],
            pendingQuestion: null,
            directInstruction: null,
            status: 'IN_PROGRESS' as const,
          };
          sessions.set(session.id, session);
          return session;
        }),
        update: vi.fn(async (id, input) => {
          const current = sessions.get(id);
          if (!current) {
            throw new Error('Session not found');
          }
          const updated = { ...current, ...input };
          sessions.set(id, updated);
          return updated;
        }),
      })
      .overrideProvider(MarketingCampaignRepository)
      .useValue({
        list: vi.fn(async ({ franchiseeId, page, limit }) => {
          const items = [...campaigns.values()].filter(
            (campaign) =>
              campaign.franchiseeId === franchiseeId && !campaign.deletedAt,
          );
          return {
            data: items.slice((page - 1) * limit, page * limit),
            meta: {
              total: items.length,
              page,
              limit,
              totalPages: Math.ceil(items.length / limit) || 0,
            },
          };
        }),
        findById: vi.fn(async (id: string) => {
          const campaign = campaigns.get(id);
          if (!campaign || campaign.deletedAt) {
            return null;
          }
          return campaign;
        }),
        create: vi.fn(async (input) => {
          const campaign = {
            id: CAMPAIGN_ID,
            ...input,
            createdAt: new Date(),
            deletedAt: null,
          };
          campaigns.set(campaign.id, campaign);
          return campaign;
        }),
        softDelete: vi.fn(async (id, franchiseeId) => {
          const campaign = campaigns.get(id);
          if (!campaign || campaign.franchiseeId !== franchiseeId) {
            return false;
          }
          campaign.deletedAt = new Date();
          return true;
        }),
      })
      .overrideProvider(MarketingPostRepository)
      .useValue({
        findById: vi.fn(async (id: string) => {
          const post = posts.get(id);
          if (!post || post.deletedAt) {
            return null;
          }
          return post;
        }),
        listByCampaignId: vi.fn(async (campaignId: string) =>
          [...posts.values()].filter(
            (post) => post.campaignId === campaignId && !post.deletedAt,
          ),
        ),
        create: vi.fn(async (input) => {
          const post = {
            id: POST_ID,
            ...input,
            imageStatus: input.imageStatus ?? 'PENDING',
            createdAt: new Date(),
            deletedAt: null,
          };
          posts.set(post.id, post);
          return post;
        }),
        updatePayload: vi.fn(async (id, payload) => {
          const post = posts.get(id);
          if (!post) {
            throw new Error('Post not found');
          }
          post.payload = payload;
          return post;
        }),
        updateImageStatus: vi.fn(async (id, imageStatus) => {
          const post = posts.get(id);
          if (post) {
            post.imageStatus = imageStatus;
          }
        }),
        softDelete: vi.fn(async (id, franchiseeId) => {
          const post = posts.get(id);
          if (!post || post.franchiseeId !== franchiseeId) {
            return false;
          }
          post.deletedAt = new Date();
          return true;
        }),
      })
      .overrideProvider(MarketingPostVersionRepository)
      .useValue({
        listByPostId: vi.fn(async (postId: string) =>
          postVersions
            .filter((version) => version.postId === postId)
            .map((version, index) => ({
              id: `version-${index}`,
              postId: version.postId,
              version: version.version,
              payload: version.payload,
              createdAt: new Date(),
            })),
        ),
        getLatestVersionNumber: vi.fn(async (postId: string) =>
          postVersions
            .filter((version) => version.postId === postId)
            .reduce((max, version) => Math.max(max, version.version), 0),
        ),
        create: vi.fn(async (input) => {
          postVersions.push(input);
          return {
            id: 'version-new',
            ...input,
            createdAt: new Date(),
          };
        }),
      })
      .overrideProvider(MarketingPostImageRepository)
      .useValue({
        listByPostId: vi.fn(async () => []),
        create: vi.fn(),
        deleteByPostId: vi.fn(),
      })
      .overrideProvider(MarketingQuotaRepository)
      .useValue({
        getCurrentCount: vi.fn(async () => quotaCount),
        increment: vi.fn(async (_franchiseeId, _period, amount = 1) => {
          quotaCount += amount;
          return quotaCount;
        }),
      })
      .overrideProvider(MarketingImageGenJobEnqueuer)
      .useValue({
        enqueue: vi.fn(async () => {
          const post = posts.get(POST_ID);
          if (post) {
            post.imageStatus = 'READY';
          }
        }),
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

  const authHeader = (): string =>
    `Bearer ${jwtService.sign({
      sub: FRANCHISEE_USER_ID,
      role: 'FRANCHISEE',
    })}`;

  it('GET /agents returns active catalog', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/marketing/agents')
      .set('Authorization', authHeader())
      .expect(200);

    expect(response.body.agents).toHaveLength(1);
    expect(response.body.agents[0].key).toBe('POST_FEED');
  });

  it('PUT/GET brand-profile persists palette', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/franchisee/marketing/brand-profile')
      .set('Authorization', authHeader())
      .send({ colors: ['#18181b', '#ffffff'], brandName: 'Guia Local' })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/marketing/brand-profile')
      .set('Authorization', authHeader())
      .expect(200);

    expect(response.body.profile.palette.colors).toEqual([
      '#18181b',
      '#ffffff',
    ]);
    expect(response.body.profile.brandName).toBe('Guia Local');
  });

  it('POST /sessions starts onboarding with first question', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/marketing/sessions')
      .set('Authorization', authHeader())
      .send({ agentKey: 'POST_FEED' })
      .expect(201);

    expect(response.body.sessionId).toBe(SESSION_ID);
    expect(response.body.question.slot).toBe('objetivo');
  });

  it('POST /sessions/:id/generate creates campaign and posts', async () => {
    sessions.set(SESSION_ID, {
      id: SESSION_ID,
      franchiseeId: FRANCHISEE_ID,
      agentId: AGENT_ID,
      agentVersionId: VERSION_ID,
      campaignId: null,
      answers: [{ slot: 'objetivo', question: 'Q', value: 'Promoção' }],
      pendingQuestion: null,
      directInstruction: null,
      status: 'READY',
    });

    const response = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/marketing/sessions/${SESSION_ID}/generate`)
      .set('Authorization', authHeader())
      .expect(201);

    expect(response.body.campaignId).toBe(CAMPAIGN_ID);
    expect(response.body.posts).toHaveLength(1);
  });

  it('GET /campaigns lists generated campaigns', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/marketing/campaigns')
      .set('Authorization', authHeader())
      .expect(200);

    expect(response.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
