import { ConfigService } from '@nestjs/config';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import { LlmReplyPolishAdapter } from '~/modules/guide-assistant/infra/llm-reply-polish.adapter';

describe('LlmReplyPolishAdapter', () => {
  const chatProvider = {
    complete: vi.fn(),
  } as unknown as AiChatProviderPort;

  const createAdapter = (enabled: boolean) => {
    const configService = {
      get: (key: string, defaultValue?: unknown) => {
        const values: Record<string, unknown> = {
          GUIDE_ASSISTANT_REPLY_POLISH_ENABLED: enabled,
          GUIDE_ASSISTANT_REPLY_POLISH_MAX_OUTPUT_TOKENS: 160,
        };
        return key in values ? values[key] : defaultValue;
      },
    } as unknown as ConfigService;

    return new LlmReplyPolishAdapter(chatProvider, configService);
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when polish is disabled', async () => {
    const adapter = createAdapter(false);

    const result = await adapter.polish({
      kind: 'NO_RESULTS',
      baseText: 'base',
      city: { name: 'Bauru' },
      query: 'padaria',
      candidateNames: [],
    });

    expect(result).toBeNull();
    expect(chatProvider.complete).not.toHaveBeenCalled();
  });

  it('returns polished text when enabled', async () => {
    vi.mocked(chatProvider.complete).mockResolvedValue({
      text: 'Poxa, ainda não achei padarias em Bauru.',
    });

    const adapter = createAdapter(true);
    const result = await adapter.polish({
      kind: 'NO_RESULTS',
      baseText: 'Não encontrei padarias em Bauru.',
      city: { name: 'Bauru' },
      query: 'padaria',
      candidateNames: [],
    });

    expect(result).toBe('Poxa, ainda não achei padarias em Bauru.');
    expect(chatProvider.complete).toHaveBeenCalledOnce();
  });

  it('returns null when chat provider fails', async () => {
    vi.mocked(chatProvider.complete).mockRejectedValue(new Error('openai down'));

    const adapter = createAdapter(true);
    const result = await adapter.polish({
      kind: 'UNRESOLVED',
      baseText: 'Não captei bem.',
      city: { name: 'Bauru' },
      query: 'padaria',
      candidateNames: ['Padaria A'],
    });

    expect(result).toBeNull();
  });
});
