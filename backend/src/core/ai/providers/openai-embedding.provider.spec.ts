import { ConfigService } from '@nestjs/config';

import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import { OpenAiEmbeddingProvider } from '~/core/ai/providers/openai-embedding.provider';

const createProvider = (createMock: ReturnType<typeof vi.fn>) => {
  const configService = {
    getOrThrow: vi.fn(() => 'test-key'),
    get: vi.fn((key: string, defaultValue?: unknown) => {
      if (key === 'OPENAI_EMBEDDING_MODEL') {
        return 'text-embedding-3-small';
      }
      if (key === 'EMBEDDING_DIMENSIONS') {
        return 1536;
      }
      return defaultValue;
    }),
  } as unknown as ConfigService;

  const usageLogger = {
    logUsage: vi.fn(),
  } as unknown as AiUsageLogger;

  const provider = new OpenAiEmbeddingProvider(configService, usageLogger);
  (provider as unknown as { client: { embeddings: { create: ReturnType<typeof vi.fn> } } }).client =
    {
      embeddings: { create: createMock },
    };

  return { provider, usageLogger, createMock };
};

describe('OpenAiEmbeddingProvider', () => {
  it('returns empty array for empty input', async () => {
    const createMock = vi.fn();
    const { provider } = createProvider(createMock);

    await expect(provider.embed([])).resolves.toEqual([]);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('embeds inputs and logs usage', async () => {
    const createMock = vi.fn().mockResolvedValue({
      data: [{ embedding: [0.1, 0.2] }],
      usage: { total_tokens: 10 },
    });
    const { provider, usageLogger } = createProvider(createMock);

    const result = await provider.embed(['hello']);

    expect(result).toEqual([{ vector: [0.1, 0.2], tokens: 10 }]);
    expect(createMock).toHaveBeenCalledWith({
      model: 'text-embedding-3-small',
      input: ['hello'],
      dimensions: 1536,
    });
    expect(usageLogger.logUsage).toHaveBeenCalledWith(
      expect.objectContaining({ capability: 'embedding' }),
    );
  });

  it('retries once before failing with AiProviderError', async () => {
    vi.useFakeTimers();
    try {
      const createMock = vi
        .fn()
        .mockRejectedValueOnce(new Error('timeout'))
        .mockRejectedValueOnce(new Error('timeout'));
      const { provider } = createProvider(createMock);

      const promise = provider.embed(['hello']);
      const assertion = expect(promise).rejects.toBeInstanceOf(AiProviderError);
      await vi.runAllTimersAsync();
      await assertion;
      expect(createMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
