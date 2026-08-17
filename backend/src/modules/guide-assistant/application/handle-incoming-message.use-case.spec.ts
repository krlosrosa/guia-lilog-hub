import { ConfigService } from '@nestjs/config';

import { DiscoverySearchFacade } from '~/modules/discovery/application/facades/discovery-search.facade';
import { AppendConversationTurnUseCase } from '~/modules/guide-assistant/application/append-conversation-turn.use-case';
import { AssistantReplyPolishPort } from '~/modules/guide-assistant/application/gateways/assistant-reply-polish.port';
import { AssistantResponderPort } from '~/modules/guide-assistant/application/gateways/assistant-responder.port';
import { ConversationStorePort } from '~/modules/guide-assistant/application/gateways/conversation-store.port';
import { EstablishmentDetailPort } from '~/modules/guide-assistant/application/gateways/establishment-detail.port';
import { EstablishmentSearchPort } from '~/modules/guide-assistant/application/gateways/establishment-search.port';
import { LlmConversationResponderPort } from '~/modules/guide-assistant/application/gateways/llm-conversation-responder.port';
import { MessagingChannelPort } from '~/modules/guide-assistant/application/gateways/messaging-channel.port';
import { GetOrCreateConversationUseCase } from '~/modules/guide-assistant/application/get-or-create-conversation.use-case';
import { HandleIncomingMessageUseCase } from '~/modules/guide-assistant/application/handle-incoming-message.use-case';
import { ResolveCityForChannelUseCase } from '~/modules/guide-assistant/application/resolve-city-for-channel.use-case';
import { AssistantMessageRepository } from '~/modules/guide-assistant/domain/assistant-message-repository.port';
import {
  GUIDE_ASSISTANT_MESSAGE_DUPLICATED_REASON,
  GUIDE_ASSISTANT_RATE_LIMITED_REASON,
  GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
} from '~/modules/guide-assistant/domain/guide-assistant-reason-codes';
import { SenderRefHasher } from '~/modules/guide-assistant/domain/sender-ref.hasher';

describe('HandleIncomingMessageUseCase', () => {
  const resolveCityForChannelUseCase = {
    execute: vi.fn(),
  } as unknown as ResolveCityForChannelUseCase;
  const getOrCreateConversationUseCase = {
    execute: vi.fn(),
  } as unknown as GetOrCreateConversationUseCase;
  const appendConversationTurnUseCase = {
    execute: vi.fn(),
  } as unknown as AppendConversationTurnUseCase;
  const establishmentSearchPort = {
    search: vi.fn(),
  } as unknown as EstablishmentSearchPort;
  const establishmentDetailPort = {
    findPublicDetailByIds: vi.fn(),
  } as unknown as EstablishmentDetailPort;
  const assistantResponderPort = {
    compose: vi.fn(),
  } as unknown as AssistantResponderPort;
  const llmConversationResponderPort = {
    respond: vi.fn(),
  } as unknown as LlmConversationResponderPort;
  const assistantReplyPolishPort = {
    polish: vi.fn(),
  } as unknown as AssistantReplyPolishPort;
  const discoverySearchFacade = {
    listCityCategoryAvailability: vi.fn(),
  } as unknown as DiscoverySearchFacade;
  const conversationStore = {
    load: vi.fn(),
    save: vi.fn(),
    checkAndIncrementRateLimit: vi.fn(),
  } as unknown as ConversationStorePort;
  const messagingChannelPort = {
    sendMessage: vi.fn(),
  } as unknown as MessagingChannelPort;
  const messageRepository = {
    findTurnByProviderMessageId: vi.fn(),
  } as unknown as AssistantMessageRepository;

  const configValues: Record<string, unknown> = {
    GUIDE_ASSISTANT_RATE_LIMIT_PER_MIN: 20,
    GUIDE_ASSISTANT_MAX_SUGGESTIONS: 5,
    GUIDE_ASSISTANT_CONVERSATION_TTL_SECONDS: 1800,
    GUIDE_ASSISTANT_LLM_MAX_CANDIDATES: 5,
    GUIDE_ASSISTANT_LLM_MAX_TURNS: 4,
    GUIDE_ASSISTANT_LLM_ENABLED: false,
    APP_PUBLIC_BASE_DOMAIN: 'example.com',
  };

  const configService = {
    get: (key: string, defaultValue?: unknown) => {
      return key in configValues ? configValues[key] : defaultValue;
    },
    getOrThrow: (key: string) => {
      if (key === 'APP_PUBLIC_BASE_DOMAIN') {
        return 'example.com';
      }
      throw new Error(`missing ${key}`);
    },
  } as unknown as ConfigService;

  const senderRefHasher = {
    hash: vi.fn((value: string) => `hash:${value}`),
  } as unknown as SenderRefHasher;

  const useCase = new HandleIncomingMessageUseCase(
    resolveCityForChannelUseCase,
    getOrCreateConversationUseCase,
    appendConversationTurnUseCase,
    establishmentSearchPort,
    establishmentDetailPort,
    assistantResponderPort,
    llmConversationResponderPort,
    assistantReplyPolishPort,
    discoverySearchFacade,
    conversationStore,
    messagingChannelPort,
    messageRepository,
    senderRefHasher,
    configService,
  );

  const memoryCandidates = [
    {
      establishmentId: 'est-1',
      name: 'Salão A',
      neighborhood: 'Centro',
      slug: 'salao-a',
      signals: {
        similarity: 0.9,
        rating: 0.6,
        proximity: 0,
        openNow: 1,
        completeness: 0.8,
      },
    },
    {
      establishmentId: 'est-2',
      name: 'Salão B',
      neighborhood: 'Jardim',
      slug: 'salao-b',
      signals: {
        similarity: 0.85,
        rating: 0.9,
        proximity: 0,
        openNow: 0,
        completeness: 0.7,
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = false;
    vi.mocked(resolveCityForChannelUseCase.execute).mockResolvedValue({
      success: true,
      city: {
        id: 'city-1',
        name: 'Huga',
        slug: 'huga',
        hostname: null,
        channelId: null,
      },
    });
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: null,
        suggestedIds: [],
        suggestedCandidates: [],
        recentTurns: [],
      },
    });
    vi.mocked(conversationStore.checkAndIncrementRateLimit).mockResolvedValue(true);
    vi.mocked(establishmentSearchPort.search).mockResolvedValue({
      candidates: [],
      hasMore: false,
      debug: {
        minSimilarity: 0.35,
        weights: {
          similarity: 0.5,
          rating: 0.2,
          proximity: 0.2,
          openNow: 0.1,
        },
        candidateLimit: 50,
        billingVitrineGateEnabled: false,
        candidatesEvaluated: 0,
      },
    });
    vi.mocked(discoverySearchFacade.listCityCategoryAvailability).mockResolvedValue([]);
    vi.mocked(assistantResponderPort.compose).mockResolvedValue({
      text: 'fallback',
      suggestions: [],
      suggestedEstablishmentIds: [],
      isFallback: true,
    });
    vi.mocked(messageRepository.findTurnByProviderMessageId).mockResolvedValue(null);
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue(null);
    vi.mocked(assistantReplyPolishPort.polish).mockResolvedValue(null);
    vi.mocked(establishmentDetailPort.findPublicDetailByIds).mockResolvedValue(new Map());
  });

  it('scopes search to resolved city id', async () => {
    await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'corte cabelo',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).toHaveBeenCalledWith(
      expect.objectContaining({ cityId: 'city-1' }),
    );
  });

  it('passes exclude ids on refine intent', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'corte cabelo',
        suggestedIds: ['est-1'],
        suggestedCandidates: memoryCandidates.slice(0, 1),
        recentTurns: [],
      },
    });

    await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'tem algum outro?',
    });

    expect(establishmentSearchPort.search).toHaveBeenCalledWith(
      expect.objectContaining({ excludeIds: ['est-1'] }),
    );
  });

  it('does not search on rank compare follow-up', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'salão',
        suggestedIds: ['est-1', 'est-2'],
        suggestedCandidates: memoryCandidates,
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'desses, qual o melhor avaliado?',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('RANK_COMPARE');
      expect(result.debug?.usedLlm).toBe(false);
      expect(result.reply.text).toContain('Salão B');
    }
  });

  it('returns rate limited reason when sender exceeds quota', async () => {
    vi.mocked(conversationStore.checkAndIncrementRateLimit).mockResolvedValue(false);

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'corte cabelo',
    });

    expect(result).toEqual({
      success: false,
      reason: GUIDE_ASSISTANT_RATE_LIMITED_REASON,
    });
  });

  it('returns search unavailable when embedding search fails', async () => {
    vi.mocked(establishmentSearchPort.search).mockRejectedValue(new Error('openai down'));

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'corte cabelo',
    });

    expect(result).toEqual({
      success: false,
      reason: GUIDE_ASSISTANT_SEARCH_UNAVAILABLE_REASON,
    });
  });

  it('returns duplicated response without appending a new turn', async () => {
    vi.mocked(messageRepository.findTurnByProviderMessageId).mockResolvedValue({
      conversationId: 'conv-1',
      assistantMessage: {
        id: 'msg-1',
        conversationId: 'conv-1',
        role: 'ASSISTANT',
        text: 'previous',
        suggestedEstablishmentIds: [],
        isFallback: true,
        providerMessageId: null,
        createdAt: new Date(),
      },
    });
    vi.mocked(conversationStore.load).mockResolvedValue({
      conversationId: 'conv-1',
      cityId: 'city-1',
      previousQuery: 'corte',
      suggestedIds: [],
      suggestedCandidates: [],
      recentTurns: [],
      lastReply: {
        text: 'previous',
        suggestions: [],
        suggestedEstablishmentIds: [],
        isFallback: true,
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'corte cabelo',
      providerMessageId: 'dup-1',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.reason).toBe(GUIDE_ASSISTANT_MESSAGE_DUPLICATED_REASON);
      expect(result.reply.text).toBe('previous');
    }
    expect(appendConversationTurnUseCase.execute).not.toHaveBeenCalled();
  });

  it('falls back deterministically on unresolved follow-up when llm is disabled', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'salão',
        suggestedIds: ['est-1', 'est-2'],
        suggestedCandidates: memoryCandidates,
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'esse é bom?',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).not.toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.usedLlm).toBe(false);
      expect(result.reply.text).not.toContain('1. Salão A');
      expect(result.reply.suggestions).toHaveLength(2);
      expect(result.reply.isFallback).toBe(false);
    }
  });

  it('classifies every turn with llm when enabled', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue({
      intent: 'NEW_QUERY',
      answer: '',
      referencedEstablishmentIds: [],
      searchQuery: 'restaurante',
    });

    await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'tem restaurante em huga',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'tem restaurante em huga',
        previousQuery: null,
      }),
    );
    expect(establishmentSearchPort.search).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'restaurante' }),
    );
  });

  it('routes gratitude through llm without searching when enabled', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'restaurante',
        suggestedIds: ['est-1'],
        suggestedCandidates: memoryCandidates.slice(0, 1),
        recentTurns: [],
      },
    });
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue({
      intent: 'ANSWER',
      answer: 'Imagina! Qualquer hora é só chamar.',
      referencedEstablishmentIds: [],
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'vlw, muito obrigado!',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.usedLlm).toBe(true);
      expect(result.reply.text).toContain('Imagina');
      expect(result.reply.suggestions).toHaveLength(0);
    }
  });

  it('falls back to deterministic routing when llm is enabled but unavailable', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue(null);
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'salão',
        suggestedIds: ['est-1', 'est-2'],
        suggestedCandidates: memoryCandidates,
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'qual tem a melhor avaliação?',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('RANK_COMPARE');
      expect(result.reply.text).toContain('Salão B');
    }
  });

  it('answers recommendation without calling llm when disabled', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'salão',
        suggestedIds: ['est-1', 'est-2'],
        suggestedCandidates: memoryCandidates,
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'qual você recomenda?',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('RANK_COMPARE');
      expect(result.reply.text).toContain('Salão B');
    }
  });

  it('answers greeting deterministically without searching or calling llm', async () => {
    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'Ola, tudo bem',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).not.toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('UNRESOLVED');
      expect(result.debug?.usedLlm).toBe(false);
      expect(result.reply.text).toContain('Tudo bem');
      expect(result.reply.isFallback).toBe(false);
    }
  });

  it('answers greeting after search without relisting previous results', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'Padarias',
        suggestedIds: ['est-1'],
        suggestedCandidates: [
          {
            establishmentId: 'est-1',
            name: 'Padaria Teste Fix 2',
            neighborhood: 'Vila Rosário',
            slug: 'padaria-teste-fix-2',
            signals: {
              similarity: 0.9,
              rating: 0.8,
              proximity: 0,
              openNow: 1,
              completeness: 1,
            },
          },
        ],
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'Boa tarde',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).not.toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('UNRESOLVED');
      expect(result.debug?.usedLlm).toBe(false);
      expect(result.reply.text).toContain('Boa tarde!');
      expect(result.reply.text).not.toContain('Padarias');
      expect(result.reply.text).not.toContain('Padaria Teste Fix 2');
      expect(result.reply.suggestions).toHaveLength(0);
    }
  });

  it('answers gratitude after search without running a new search', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'restaurante',
        suggestedIds: ['est-1'],
        suggestedCandidates: [
          {
            establishmentId: 'est-1',
            name: 'Restaurante A',
            neighborhood: 'Centro',
            slug: 'restaurante-a',
            signals: {
              similarity: 0.9,
              rating: 0.8,
              proximity: 0,
              openNow: 1,
              completeness: 1,
            },
          },
        ],
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'obrigado!',
      includeDebug: true,
    });

    expect(llmConversationResponderPort.respond).not.toHaveBeenCalled();
    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('UNRESOLVED');
      expect(result.reply.text.toLowerCase()).toMatch(/por nada|de nada|imagina/);
      expect(result.reply.text).not.toContain('obrigado');
      expect(result.reply.isFallback).toBe(false);
    }
  });

  it('blocks llm new_query when search term is conversational', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'restaurante',
        suggestedIds: ['est-1'],
        suggestedCandidates: memoryCandidates.slice(0, 1),
        recentTurns: [],
      },
    });
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue({
      intent: 'NEW_QUERY',
      answer: '',
      referencedEstablishmentIds: [],
      searchQuery: 'ok obrigado',
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'ta ok obrigado',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.usedLlm).toBe(true);
      expect(result.reply.isFallback).toBe(false);
    }
  });

  it('answers ta ok obrigado without searching when llm is unavailable', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'restaurante',
        suggestedIds: ['est-1'],
        suggestedCandidates: memoryCandidates.slice(0, 1),
        recentTurns: [],
      },
    });

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'ta ok obrigado',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('UNRESOLVED');
      expect(result.reply.text.toLowerCase()).toMatch(/por nada|de nada|imagina/);
    }
  });

  it('routes detail when llm misclassifies as answer', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'lista de padarias',
        suggestedIds: ['est-1'],
        suggestedCandidates: [
          {
            establishmentId: 'est-1',
            name: 'Padaria Teste Fix 2',
            neighborhood: 'Vila Rosário',
            slug: 'padaria-teste-fix-2',
            signals: {
              similarity: 0.9,
              rating: 0.8,
              proximity: 0,
              openNow: 1,
              completeness: 1,
            },
          },
        ],
        recentTurns: [],
      },
    });
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue({
      intent: 'ANSWER',
      answer:
        'Parece que não entendi bem o que você quis dizer com lista de padarias.',
      referencedEstablishmentIds: [],
    });
    vi.mocked(establishmentDetailPort.findPublicDetailByIds).mockResolvedValue(
      new Map([
        [
          'est-1',
          {
            establishmentId: 'est-1',
            name: 'Padaria Teste Fix 2',
            neighborhood: 'Vila Rosário',
            slug: 'padaria-teste-fix-2',
            hoursSummary: 'Aberto agora',
            phone: '14999990000',
            whatsapp: null,
            profileUrl: 'https://huga.example.com',
          },
        ],
      ]),
    );

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'falei mais sobre essa padaria teste fix',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(establishmentDetailPort.findPublicDetailByIds).toHaveBeenCalled();
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('DETAIL');
      expect(result.reply.text).toContain('14999990000');
    }
  });

  it('routes detail when llm misclassifies as new_query', async () => {
    configValues.GUIDE_ASSISTANT_LLM_ENABLED = true;
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'restaurante',
        suggestedIds: ['est-1'],
        suggestedCandidates: [
          {
            establishmentId: 'est-1',
            name: 'Padaria Teste Fix 2',
            neighborhood: 'Vila Rosário',
            slug: 'padaria-teste-fix-2',
            signals: {
              similarity: 0.9,
              rating: 0.8,
              proximity: 0,
              openNow: 1,
              completeness: 1,
            },
          },
        ],
        recentTurns: [],
      },
    });
    vi.mocked(llmConversationResponderPort.respond).mockResolvedValue({
      intent: 'NEW_QUERY',
      answer: '',
      referencedEstablishmentIds: [],
      searchQuery: 'restaurante',
    });
    vi.mocked(establishmentDetailPort.findPublicDetailByIds).mockResolvedValue(
      new Map([
        [
          'est-1',
          {
            establishmentId: 'est-1',
            name: 'Padaria Teste Fix 2',
            neighborhood: 'Vila Rosário',
            slug: 'padaria-teste-fix-2',
            hoursSummary: 'Aberto agora',
            phone: '14999990000',
            whatsapp: null,
            profileUrl: 'https://huga.example.com',
          },
        ],
      ]),
    );

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'me fale um pouco mais sobre essa padaria teste fix 2',
      includeDebug: true,
    });

    expect(establishmentSearchPort.search).not.toHaveBeenCalled();
    expect(establishmentDetailPort.findPublicDetailByIds).toHaveBeenCalledWith(
      'city-1',
      ['est-1'],
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.debug?.intent).toBe('DETAIL');
      expect(result.reply.text).toContain('Padaria Teste Fix 2');
      expect(result.reply.text).toContain('14999990000');
    }
  });

  it('polishes zero-result fallback when reply polish is enabled', async () => {
    vi.mocked(assistantReplyPolishPort.polish).mockResolvedValue(
      'Poxa, ainda não achei padarias em Huga.',
    );

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'padaria para ir',
      includeDebug: true,
    });

    expect(assistantReplyPolishPort.polish).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'NO_RESULTS' }),
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.reply.text).toBe('Poxa, ainda não achei padarias em Huga.');
      expect(result.debug?.usedLlm).toBe(true);
    }
  });

  it('does not polish successful search results', async () => {
    vi.mocked(establishmentSearchPort.search).mockResolvedValue({
      candidates: [
        {
          id: 'est-1',
          name: 'Padaria A',
          slug: 'padaria-a',
          neighborhood: 'Centro',
          similarity: 0.9,
          score: 0.8,
          signals: {
            similarity: 0.9,
            rating: 0.8,
            proximity: 0,
            openNow: 1,
            completeness: 1,
          },
        },
      ],
      hasMore: false,
      debug: {
        minSimilarity: 0.35,
        weights: {
          similarity: 0.5,
          rating: 0.2,
          proximity: 0.2,
          openNow: 0.1,
        },
        candidateLimit: 50,
        billingVitrineGateEnabled: false,
        candidatesEvaluated: 1,
      },
    });
    vi.mocked(assistantResponderPort.compose).mockResolvedValue({
      text: 'Achei opções',
      suggestions: [],
      suggestedEstablishmentIds: ['est-1'],
      isFallback: false,
    });

    await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'padaria',
    });

    expect(assistantReplyPolishPort.polish).not.toHaveBeenCalled();
  });

  it('polishes unresolved fallback when llm conversation is unavailable', async () => {
    vi.mocked(getOrCreateConversationUseCase.execute).mockResolvedValue({
      success: true,
      conversationId: 'conv-1',
      state: {
        conversationId: 'conv-1',
        cityId: 'city-1',
        previousQuery: 'salão',
        suggestedIds: ['est-1', 'est-2'],
        suggestedCandidates: memoryCandidates,
        recentTurns: [],
      },
    });
    vi.mocked(assistantReplyPolishPort.polish).mockResolvedValue(
      'Não entendi direito, mas olha a lista que separei.',
    );

    const result = await useCase.execute({
      citySlug: 'huga',
      senderId: 'admin-1',
      message: 'esse é bom?',
      includeDebug: true,
    });

    expect(assistantReplyPolishPort.polish).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'UNRESOLVED' }),
    );
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.reply.text).toBe('Não entendi direito, mas olha a lista que separei.');
      expect(result.debug?.usedLlm).toBe(true);
    }
  });
});
