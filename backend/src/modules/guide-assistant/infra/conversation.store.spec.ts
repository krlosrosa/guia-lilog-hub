import { ConfigService } from '@nestjs/config';

import { InMemoryConversationStore } from '~/modules/guide-assistant/infra/in-memory-conversation.store';
import { RedisConversationStore } from '~/modules/guide-assistant/infra/redis-conversation.store';

describe('InMemoryConversationStore', () => {
  let store: InMemoryConversationStore;

  beforeEach(() => {
    store = new InMemoryConversationStore();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('expires conversation state after ttl', async () => {
    await store.save(
      {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: null,
        suggestedIds: [],
        suggestedCandidates: [],
        recentTurns: [],
      },
      30,
    );

    vi.advanceTimersByTime(31_000);
    await expect(store.load('conv-1')).resolves.toBeNull();
  });

  it('renews ttl on save activity', async () => {
    await store.save(
      {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'corte',
        suggestedIds: [],
        suggestedCandidates: [],
        recentTurns: [],
      },
      30,
    );

    vi.advanceTimersByTime(20_000);

    await store.save(
      {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'corte',
        suggestedIds: ['a'],
        suggestedCandidates: [],
        recentTurns: [],
      },
      30,
    );

    vi.advanceTimersByTime(20_000);
    await expect(store.load('conv-1')).resolves.not.toBeNull();
  });

  it('enforces rate limit per sender', async () => {
    await expect(
      store.checkAndIncrementRateLimit('sender-1', 2, 60),
    ).resolves.toBe(true);
    await expect(
      store.checkAndIncrementRateLimit('sender-1', 2, 60),
    ).resolves.toBe(true);
    await expect(
      store.checkAndIncrementRateLimit('sender-1', 2, 60),
    ).resolves.toBe(false);
  });
});

describe('RedisConversationStore (memory mode)', () => {
  let store: RedisConversationStore;

  beforeEach(() => {
    const configService = {
      get: (key: string, defaultValue?: unknown) => {
        if (key === 'GUIDE_ASSISTANT_CONVERSATION_STORE') {
          return 'memory';
        }
        if (key === 'GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS') {
          return 1800;
        }
        return defaultValue;
      },
      getOrThrow: () => {
        throw new Error('unexpected getOrThrow in memory mode');
      },
    } as unknown as ConfigService;

    store = new RedisConversationStore(configService);
    store.onModuleInit();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('persists and expires conversation state in memory mode', async () => {
    await store.save(
      {
        conversationId: 'conv-2',
        cityId: 'city-1',
        previousQuery: null,
        suggestedIds: [],
        suggestedCandidates: [],
        recentTurns: [],
      },
      10,
    );

    await expect(store.load('conv-2')).resolves.not.toBeNull();
    vi.advanceTimersByTime(11_000);
    await expect(store.load('conv-2')).resolves.toBeNull();
  });
});
