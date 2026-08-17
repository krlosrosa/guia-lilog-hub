import { ConfigService } from '@nestjs/config';

import { AiChatProviderPort } from '~/core/ai/ai-chat.provider.abstract';
import {
  AI_PROVIDER_INVALID_RESPONSE_REASON,
  AiProviderError,
} from '~/core/ai/ai-provider.error';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import type { ExtractionContext } from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { LlmExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/llm-extraction.strategy';

// Estrutura que o pruner atual reconhece como painel de dia; a task 2.0 move essa
// dependência de layout para o adapter de site.
const PROGRAMMING_HTML = `<html><body>
  <div id="programacao-dia-1" class="content-programacao" aria-labelledby="btn-dia-20260812">
    <h3>Duna 2</h3><span>19:30</span>
  </div>
</body></html>`;

describe('LlmExtractionStrategy', () => {
  const chatProvider = {
    complete: vi.fn(),
  } as unknown as AiChatProviderPort;

  const configService = {
    get: (_key: string, defaultValue?: unknown) => defaultValue,
  } as unknown as ConfigService;

  const strategy = new LlmExtractionStrategy(
    chatProvider,
    configService,
    new ProgrammingNormalizerService(),
    new CinemaHtmlPrunerService(),
    new HtmlToMarkdownService(),
  );

  const context: ExtractionContext = {
    html: PROGRAMMING_HTML,
    sourceUrl: 'https://cinema.example/programacao',
    weekStart: '2026-08-10',
    cinemaId: 'cinema-1',
    forceLlm: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('always supports the context — it is the last resort layer', async () => {
    await expect(strategy.supports()).resolves.toBe(true);
  });

  it('returns normalized programming when structured output is valid', async () => {
    vi.mocked(chatProvider.complete).mockResolvedValue({
      films: [
        {
          title: 'Duna 2',
          synopsis: null,
          durationMinutes: 166,
          ageRating: '14',
          ticketUrl: 'https://cinema.example/duna',
          posterUrl: null,
          sessions: [
            {
              date: '2026-08-12',
              startTime: '19:30',
              room: 'Sala 1',
              format: '2D',
              priceFullCents: 'R$ 32,00',
              priceHalfCents: null,
            },
          ],
        },
      ],
    });

    const result = await strategy.extract(context);

    expect(result.films).toHaveLength(1);
    expect(result.films[0]?.sessions[0]).toMatchObject({
      date: '2026-08-12',
      startTime: '19:30',
      priceFullCents: 3200,
      priceHalfCents: null,
    });
    expect(chatProvider.complete).toHaveBeenCalledOnce();
    expect(chatProvider.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        consumer: 'cinema-agenda',
        messages: [
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('Duna 2'),
          }),
        ],
      }),
    );
  });

  it('converts the html to markdown itself instead of receiving it ready', async () => {
    vi.mocked(chatProvider.complete).mockResolvedValue({ films: [] });

    await strategy.extract(context);

    const payload = vi.mocked(chatProvider.complete).mock.calls[0]?.[0];
    const content = payload?.messages[0]?.content ?? '';

    expect(content).toContain('Duna 2');
    expect(content).not.toContain('<div');
  });

  it('returns empty programming without calling the provider when there is no text', async () => {
    const result = await strategy.extract({
      ...context,
      html: '<html><body><script>var a = 1;</script></body></html>',
    });

    expect(chatProvider.complete).not.toHaveBeenCalled();
    expect(result.films).toEqual([]);
  });

  it('retries safeParse up to three attempts before succeeding', async () => {
    vi.mocked(chatProvider.complete)
      .mockResolvedValueOnce({ films: [{ title: 'Ok', sessions: [{ date: 'x' }] }] })
      .mockResolvedValueOnce({ films: [{ title: 'Ok', sessions: [{ date: 'x' }] }] })
      .mockResolvedValueOnce({
        films: [
          {
            title: 'Ok',
            sessions: [{ date: '2026-08-12', startTime: '14:00' }],
          },
        ],
      });

    const result = await strategy.extract(context);

    expect(result.films[0]?.sessions).toHaveLength(1);
    expect(chatProvider.complete).toHaveBeenCalledTimes(3);
  });

  it('propagates AiProviderError from the chat provider', async () => {
    const providerError = new AiProviderError(
      'OpenAI unavailable',
      AI_PROVIDER_INVALID_RESPONSE_REASON,
    );
    vi.mocked(chatProvider.complete).mockRejectedValue(providerError);

    await expect(strategy.extract(context)).rejects.toBe(providerError);
  });

  it('throws AiProviderError when structured output stays invalid', async () => {
    vi.mocked(chatProvider.complete).mockResolvedValue({ invalid: true });

    await expect(strategy.extract(context)).rejects.toMatchObject({
      name: 'AiProviderError',
      reason: AI_PROVIDER_INVALID_RESPONSE_REASON,
    });
    expect(chatProvider.complete).toHaveBeenCalledTimes(3);
  });
});
