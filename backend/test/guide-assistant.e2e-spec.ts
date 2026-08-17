import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import { AiEmbeddingProviderPort } from '~/core/ai/ai-embedding.provider.abstract';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { AssistantConversationRepository } from '~/modules/guide-assistant/domain/assistant-conversation-repository.port';
import { AssistantMessageRepository } from '~/modules/guide-assistant/domain/assistant-message-repository.port';
import { MessagingChannelRepository } from '~/modules/guide-assistant/domain/messaging-channel-repository.port';
import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import { EstablishmentDetailPort } from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import { LlmConversationResponderPort } from '~/modules/guide-assistant/application/gateways/llm-conversation-responder.port';
import { AssistantReplyPolishPort } from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';
import { InMemoryConversationStore } from '~/modules/guide-assistant/infra/in-memory-conversation.store';
import {
  FakeEmbeddingProvider,
  InMemorySemanticIndexRepository,
  textToEmbeddingVector,
} from '~/testing/fakes/fake-embedding.provider';

const SUPER_ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const SUPER_ADMIN_EMAIL = 'super.admin@example.com';
const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_EMAIL = 'franqueado@example.com';
const CITY_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CITY_B_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BARBER_A_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BARBER_B_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const BARBER_INACTIVE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

const BARBER_TEXT = 'barbearia corte cabelo barba';
const RESTAURANT_TEXT = 'restaurante jantar comida almoco';

class InMemoryAssistantConversationRepository extends AssistantConversationRepository {
  private readonly records = new Map<string, {
    id: string;
    cityId: string;
    channelId: string | null;
    senderRef: string;
    status: 'ACTIVE' | 'EXPIRED';
    startedAt: Date;
    lastActivityAt: Date;
  }>();

  async findActive(channelId: string | null, senderRef: string) {
    for (const record of this.records.values()) {
      if (
        record.status === 'ACTIVE' &&
        record.channelId === channelId &&
        record.senderRef === senderRef
      ) {
        return record;
      }
    }
    return null;
  }

  async findById(id: string) {
    return this.records.get(id) ?? null;
  }

  async create(input: {
    cityId: string;
    channelId: string | null;
    senderRef: string;
  }) {
    const id = crypto.randomUUID();
    const now = new Date();
    const record = {
      id,
      cityId: input.cityId,
      channelId: input.channelId,
      senderRef: input.senderRef,
      status: 'ACTIVE' as const,
      startedAt: now,
      lastActivityAt: now,
    };
    this.records.set(id, record);
    return record;
  }

  async touchActivity(conversationId: string): Promise<void> {
    const record = this.records.get(conversationId);
    if (record) {
      record.lastActivityAt = new Date();
    }
  }

  async expire(conversationId: string): Promise<void> {
    const record = this.records.get(conversationId);
    if (record) {
      record.status = 'EXPIRED';
    }
  }
}

class InMemoryAssistantMessageRepository extends AssistantMessageRepository {
  private readonly messages: Array<{
    id: string;
    conversationId: string;
    role: 'USER' | 'ASSISTANT';
    text: string;
    suggestedEstablishmentIds: string[];
    isFallback: boolean;
    providerMessageId: string | null;
    createdAt: Date;
  }> = [];

  async append(input: {
    conversationId: string;
    role: 'USER' | 'ASSISTANT';
    text: string;
    suggestedEstablishmentIds?: string[];
    isFallback?: boolean;
    providerMessageId?: string | null;
  }) {
    const record = {
      id: crypto.randomUUID(),
      conversationId: input.conversationId,
      role: input.role,
      text: input.text,
      suggestedEstablishmentIds: input.suggestedEstablishmentIds ?? [],
      isFallback: input.isFallback ?? false,
      providerMessageId: input.providerMessageId ?? null,
      createdAt: new Date(),
    };
    this.messages.push(record);
    return record;
  }

  async existsByProviderMessageId(providerMessageId: string) {
    return this.messages.some(
      (message) => message.providerMessageId === providerMessageId,
    );
  }

  async findTurnByProviderMessageId(providerMessageId: string) {
    const userMessage = this.messages.find(
      (message) => message.providerMessageId === providerMessageId,
    );
    if (!userMessage) {
      return null;
    }

    const assistantMessage = this.messages.find(
      (message) =>
        message.conversationId === userMessage.conversationId &&
        message.role === 'ASSISTANT' &&
        message.createdAt >= userMessage.createdAt,
    );

    if (!assistantMessage) {
      return null;
    }

    return {
      conversationId: userMessage.conversationId,
      assistantMessage,
    };
  }

  async listByConversation(query: { conversationId: string; page: number; limit: number }) {
    const data = this.messages.filter(
      (message) => message.conversationId === query.conversationId,
    );
    return {
      data,
      meta: {
        total: data.length,
        page: query.page,
        limit: query.limit,
        totalPages: 1,
      },
    };
  }
}

describe('Guide assistant admin (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let semanticIndexRepository: InMemorySemanticIndexRepository;
  const llmRespond = vi.fn();
  const replyPolish = vi.fn();

  beforeAll(async () => {
    semanticIndexRepository = new InMemorySemanticIndexRepository();
    llmRespond.mockResolvedValue(null);
    replyPolish.mockResolvedValue(null);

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
      .overrideProvider(AiChatProviderPort)
      .useValue({
        complete: vi.fn(),
      })
      .overrideProvider(LlmConversationResponderPort)
      .useValue({
        respond: llmRespond,
      })
      .overrideProvider(AssistantReplyPolishPort)
      .useValue({
        polish: replyPolish,
      })
      .overrideProvider(EstablishmentDetailPort)
      .useValue({
        findPublicDetailByIds: vi.fn(async (_cityId: string, ids: string[]) => {
          const details = new Map<string, {
            establishmentId: string;
            name: string;
            neighborhood: string | null;
            slug: string;
            hoursSummary: string;
            phone: string | null;
            whatsapp: string | null;
            profileUrl: string;
          }>();

          for (const id of ids) {
            if (id === BARBER_A_ID) {
              details.set(id, {
                establishmentId: BARBER_A_ID,
                name: 'Barbearia Centro',
                neighborhood: 'Centro',
                slug: 'barbearia-centro',
                hoursSummary: 'Aberto agora',
                phone: '14999998888',
                whatsapp: null,
                profileUrl: 'https://cidade-a.guia.local',
              });
            }
          }

          return details;
        }),
      })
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
      .overrideProvider(CitiesFacade)
      .useValue({
        findLocationById: vi.fn(async (cityId: string) => {
          if (cityId === CITY_A_ID) {
            return { cityId: CITY_A_ID, slug: 'cidade-a', hostname: null };
          }
          if (cityId === CITY_B_ID) {
            return { cityId: CITY_B_ID, slug: 'cidade-b', hostname: null };
          }
          return null;
        }),
        findBySlug: vi.fn(async (slug: string) => {
          if (slug === 'cidade-a') {
            return {
              cityId: CITY_A_ID,
              name: 'Cidade A',
              slug: 'cidade-a',
              hostname: null,
              isActive: true,
            };
          }
          if (slug === 'cidade-b') {
            return {
              cityId: CITY_B_ID,
              name: 'Cidade B',
              slug: 'cidade-b',
              hostname: null,
              isActive: true,
            };
          }
          return null;
        }),
        findActiveBySlug: vi.fn(async (slug: string) => {
          if (slug === 'cidade-a') {
            return {
              cityId: CITY_A_ID,
              name: 'Cidade A',
              slug: 'cidade-a',
              hostname: null,
            };
          }
          if (slug === 'cidade-b') {
            return {
              cityId: CITY_B_ID,
              name: 'Cidade B',
              slug: 'cidade-b',
              hostname: null,
            };
          }
          return null;
        }),
      })
      .overrideProvider(AssistantConversationRepository)
      .useClass(InMemoryAssistantConversationRepository)
      .overrideProvider(AssistantMessageRepository)
      .useClass(InMemoryAssistantMessageRepository)
      .overrideProvider(MessagingChannelRepository)
      .useValue({
        findByCityId: vi.fn(),
        findByExternalId: vi.fn(),
        create: vi.fn(),
        upsert: vi.fn(),
      })
      .overrideProvider(ConversationStorePort)
      .useValue(new InMemoryConversationStore())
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
            GUIDE_ASSISTANT_CONVERSATION_STORE: 'memory',
            GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS: 1800,
            GUIDE_ASSISTANT_LLM_ENABLED: true,
            GUIDE_ASSISTANT_MAX_SUGGESTIONS: 1,
            GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN: 100,
            GUIDE_ASSISTANT_SENDER_REF_SALT: 'test-guide-assistant-salt',
            APP_PUBLIC_BASE_DOMAIN: 'guia.local',
          };

          return key in overrides ? overrides[key] : defaultValue;
        },
        getOrThrow: (key: string) => {
          const overrides: Record<string, unknown> = {
            APP_PUBLIC_BASE_DOMAIN: 'guia.local',
            GUIDE_ASSISTANT_SENDER_REF_SALT: 'test-guide-assistant-salt',
            JWT_ACCESS_SECRET: 'x'.repeat(32),
            REDIS_URL: 'redis://localhost:6379',
          };
          if (key in overrides) {
            return overrides[key];
          }
          return key;
        },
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
      establishmentId: BARBER_A_ID,
      cityId: CITY_A_ID,
      name: 'Barbearia Centro',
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
      categoryId: 'cat-beleza',
      categoryName: 'Beleza',
      categorySlug: 'beleza',
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: BARBER_INACTIVE_ID,
      cityId: CITY_A_ID,
      name: 'Barbearia Inativa',
      slug: 'barbearia-inativa',
      neighborhood: 'Centro',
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

    semanticIndexRepository.seedEstablishment({
      establishmentId: BARBER_B_ID,
      cityId: CITY_B_ID,
      name: 'Barbearia Outra Cidade',
      slug: 'barbearia-b',
      neighborhood: 'Centro',
      similarity: 0,
      lat: -22.905,
      lng: -47.06,
      averageRating: 4.5,
      businessHours: null,
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(BARBER_TEXT),
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: 'barber-a2',
      cityId: CITY_A_ID,
      name: 'Barbearia Norte',
      slug: 'barbearia-norte',
      neighborhood: 'Norte',
      similarity: 0,
      lat: -22.907,
      lng: -47.062,
      averageRating: 4.2,
      businessHours: null,
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(BARBER_TEXT),
      categoryId: 'cat-beleza',
      categoryName: 'Beleza',
      categorySlug: 'beleza',
    });

    semanticIndexRepository.seedEstablishment({
      establishmentId: 'rest-a',
      cityId: CITY_A_ID,
      name: 'Restaurante A',
      slug: 'restaurante-a',
      neighborhood: 'Jardins',
      similarity: 0,
      lat: -22.91,
      lng: -47.07,
      averageRating: 4,
      businessHours: null,
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(RESTAURANT_TEXT),
      categoryId: 'cat-food',
      categoryName: 'Alimentação',
      categorySlug: 'alimentacao',
    });

    semanticIndexRepository.seedEstablishment({
      cityId: CITY_A_ID,
      name: 'Restaurante B',
      slug: 'restaurante-b',
      neighborhood: 'Centro',
      similarity: 0,
      lat: -22.9055,
      lng: -47.0605,
      averageRating: 4.8,
      businessHours: null,
      isComplete: true,
      isActive: true,
      status: 'INDEXED',
      billingEligible: true,
      billingEligibleUntil: null,
      embedding: textToEmbeddingVector(RESTAURANT_TEXT),
      categoryId: 'cat-food',
      categoryName: 'Alimentação',
      categorySlug: 'alimentacao',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  function token(role: 'SUPER_ADMIN' | 'FRANCHISEE', userId: string, email: string) {
    return jwtService.sign({ sub: userId, email, role });
  }

  it('1) returns ranked suggestions with debug for hair-cut query', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    expect(response.body.conversationId).toBeDefined();
    expect(response.body.reply.suggestions.length).toBeGreaterThan(0);
    expect(response.body.reply.suggestions[0]).toMatchObject({
      establishmentId: BARBER_A_ID,
      name: 'Barbearia Centro',
      neighborhood: 'Centro',
      slug: 'barbearia-centro',
    });
    expect(response.body.debug.intent).toBe('NEW_QUERY');
    expect(response.body.debug.items.length).toBeGreaterThan(0);
    expect(response.body.debug.items[0].similarity).toBeGreaterThan(0);
  });

  it('2) isolates results by city slug', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'barbearia corte cabelo barba',
      })
      .expect(200);

    const ids = response.body.reply.suggestions.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    expect(ids).toContain(BARBER_A_ID);
    expect(ids).not.toContain(BARBER_B_ID);
  });

  it('3) excludes inactive establishment from suggestions', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const ids = response.body.reply.suggestions.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    expect(ids).not.toContain(BARBER_INACTIVE_ID);
  });

  it('4) refine returns different suggestions in same conversation', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const second = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'tem algum outro?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(second.body.debug.intent).toBe('REFINE');
    const firstIds = first.body.reply.suggestions.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    const secondIds = second.body.reply.suggestions.map(
      (item: { establishmentId: string }) => item.establishmentId,
    );
    expect(firstIds.length).toBeGreaterThan(0);
    expect(secondIds.some((id: string) => !firstIds.includes(id))).toBe(true);
  });

  it('5) fallback for unrelated query with honest categories', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'zzxxqq telescopio quantico',
      })
      .expect(200);

    expect(response.body.reply.isFallback).toBe(true);
    expect(response.body.reply.suggestions).toEqual([]);
    expect(response.body.debug.candidatesEvaluated).toBe(0);
    expect(response.body.reply.text).toContain('Beleza');
  });

  it('6) returns 403 for franchisee role', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set(
        'Authorization',
        `Bearer ${token('FRANCHISEE', FRANCHISEE_USER_ID, FRANCHISEE_EMAIL)}`,
      )
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo',
      })
      .expect(403);
  });

  it('7) ranks best rated from memory without a new search', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'tem algum outro?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    const rank = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'desses, qual o melhor avaliado?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(rank.body.debug.intent).toBe('RANK_COMPARE');
    expect(rank.body.debug.usedLlm).toBe(false);
    expect(rank.body.reply.text).toContain('Barbearia');
  });

  it('8) returns detail for a numbered item from memory', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const detail = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'me fala mais do número 1',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(detail.body.debug.intent).toBe('DETAIL');
    expect(detail.body.reply.text).toContain('14999998888');
  });

  it('9) switches to a new search mid conversation', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const next = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'e um restaurante?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(next.body.debug.intent).toBe('NEW_QUERY');
    expect(next.body.reply.text.toLowerCase()).toContain('restaurante');
  });

  it('10) refuses off-topic questions politely', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const offTopic = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'qual a capital da França?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(offTopic.body.debug.intent).toBe('OUT_OF_SCOPE');
    expect(offTopic.body.reply.text.toLowerCase()).toContain('guia');
  });

  it('11) refuses proximity ranking without geographic origin', async () => {
    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const proximity = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'qual o mais perto?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(proximity.body.debug.intent).toBe('RANK_COMPARE');
    expect(proximity.body.reply.text).toContain('Não consigo ordenar por distância');
  });

  it('12) falls back deterministically when llm is unavailable', async () => {
    llmRespond.mockResolvedValueOnce(null);

    const first = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'corte cabelo barbearia',
      })
      .expect(200);

    const unresolved = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'esse é bom?',
        conversationId: first.body.conversationId,
      })
      .expect(200);

    expect(unresolved.body.debug.usedLlm).toBe(false);
    expect(unresolved.body.reply.text).toMatch(/Não captei bem|não entendi direito/i);
    expect(unresolved.body.reply.suggestions.length).toBeGreaterThan(0);
    expect(unresolved.body.reply.isFallback).toBe(false);
    expect(llmRespond).toHaveBeenCalled();
  });

  it('13) returns friendly zero-result reply for padaria query', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'padaria para ir',
      })
      .expect(200);

    expect(response.body.reply.isFallback).toBe(true);
    expect(response.body.reply.text.toLowerCase()).toContain('padaria');
    expect(response.body.reply.text.toLowerCase()).toMatch(/você|vitrine|achei|por enquanto/);
    expect(response.body.debug.usedLlm).toBe(false);
    expect(replyPolish).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'NO_RESULTS' }),
    );
  });

  it('14) uses reply polish on zero-result fallback when available', async () => {
    replyPolish.mockResolvedValueOnce(
      'Poxa, ainda não achei padarias em Cidade A — mas dá uma olhada na vitrine.',
    );

    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/guide-assistant/test')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN', SUPER_ADMIN_ID, SUPER_ADMIN_EMAIL)}`)
      .send({
        citySlug: 'cidade-a',
        message: 'padaria para ir',
      })
      .expect(200);

    expect(response.body.reply.text).toContain('Poxa, ainda não achei padarias');
    expect(response.body.debug.usedLlm).toBe(true);
    expect(response.body.reply.isFallback).toBe(true);
  });
});
