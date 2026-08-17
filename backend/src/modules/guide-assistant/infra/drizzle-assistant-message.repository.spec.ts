import type { DrizzleService } from '~/core/database/drizzle.service';
import { DrizzleAssistantMessageRepository } from '~/modules/guide-assistant/infra/drizzle-assistant-message.repository';

type QueryChain = {
  select: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  offset: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  values: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

function createQueryChain(): QueryChain {
  const chain = {} as QueryChain;

  chain.select = vi.fn().mockReturnValue(chain);
  chain.from = vi.fn().mockReturnValue(chain);
  chain.where = vi.fn().mockReturnValue(chain);
  chain.orderBy = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.offset = vi.fn().mockResolvedValue([]);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.values = vi.fn().mockReturnValue(chain);
  chain.returning = vi.fn().mockResolvedValue([]);

  return chain;
}

function createRepository() {
  const chain = createQueryChain();
  const drizzleService = {
    db: chain,
  } as unknown as DrizzleService;

  return {
    repository: new DrizzleAssistantMessageRepository(drizzleService),
    chain,
  };
}

describe('DrizzleAssistantMessageRepository', () => {
  it('maps appended row fields into AssistantMessageRecord shape', async () => {
    const { repository, chain } = createRepository();
    const createdAt = new Date('2026-08-14T12:00:00.000Z');

    chain.returning.mockResolvedValue([
      {
        id: 'msg-1',
        conversationId: 'conv-1',
        role: 'USER',
        text: 'corte cabelo',
        suggestedEstablishmentIds: [],
        isFallback: false,
        providerMessageId: 'provider-1',
        createdAt,
      },
    ]);

    const result = await repository.append({
      conversationId: 'conv-1',
      role: 'USER',
      text: 'corte cabelo',
      providerMessageId: 'provider-1',
    });

    expect(result).toEqual({
      id: 'msg-1',
      conversationId: 'conv-1',
      role: 'USER',
      text: 'corte cabelo',
      suggestedEstablishmentIds: [],
      isFallback: false,
      providerMessageId: 'provider-1',
      createdAt,
    });
  });

  it('detects duplicate provider_message_id via existsByProviderMessageId', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValue([{ id: 'msg-1' }]);

    const exists = await repository.existsByProviderMessageId('provider-dup');

    expect(exists).toBe(true);
    expect(chain.where).toHaveBeenCalled();
  });

  it('returns false when provider_message_id is not found', async () => {
    const { repository, chain } = createRepository();

    chain.limit.mockResolvedValue([]);

    const exists = await repository.existsByProviderMessageId('provider-new');

    expect(exists).toBe(false);
  });

  it('returns paginated messages ordered by createdAt', async () => {
    const { repository, chain } = createRepository();
    const createdAt = new Date('2026-08-14T12:00:00.000Z');

    chain.where
      .mockResolvedValueOnce([{ total: 1 }])
      .mockReturnValue(chain);
    chain.offset.mockResolvedValue([
      {
        id: 'msg-1',
        conversationId: 'conv-1',
        role: 'ASSISTANT',
        text: 'Encontrei opções',
        suggestedEstablishmentIds: ['est-1'],
        isFallback: false,
        providerMessageId: null,
        createdAt,
      },
    ]);

    const result = await repository.listByConversation({
      conversationId: 'conv-1',
      page: 1,
      limit: 20,
    });

    expect(result.data).toHaveLength(1);
    expect(result.meta.total).toBe(1);
    expect(result.data[0]?.suggestedEstablishmentIds).toEqual(['est-1']);
  });
});
