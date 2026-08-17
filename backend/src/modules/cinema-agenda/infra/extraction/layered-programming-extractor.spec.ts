import { ConfigService } from '@nestjs/config';
import type { Mock } from 'vitest';

import {
  AI_PROVIDER_UNAVAILABLE_REASON,
  AiProviderError,
} from '~/core/ai/ai-provider.error';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  CinemaExtractionStrategy,
  type ExtractionContext,
  type ExtractionLayer,
} from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import { ProgrammingExtractionFailedError } from '~/modules/cinema-agenda/domain/extraction/programming-extraction.error';
import {
  PROGRAMMING_VALIDATION_NO_FILMS,
  ProgrammingResultValidator,
} from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { LayeredProgrammingExtractor } from '~/modules/cinema-agenda/infra/extraction/layered-programming-extractor';

const weekStart = '2026-08-10';
const cityId = 'city-1';

const context: ExtractionContext = {
  html: '<html><body>programação</body></html>',
  sourceUrl: 'https://cinema.example.com/programacao',
  weekStart,
  cinemaId: 'cinema-1',
  cityId,
  forceLlm: false,
  quotaPreDebited: false,
};

function programming(title: string): ExtractedProgramming {
  return {
    films: [
      {
        title,
        synopsis: null,
        durationMinutes: null,
        ageRating: null,
        ticketUrl: null,
        posterUrl: null,
        sessions: [
          {
            date: '2026-08-12',
            startTime: '19:00',
            room: null,
            format: null,
            priceFullCents: null,
            priceHalfCents: null,
          },
        ],
      },
    ],
  };
}

class FakeStrategy extends CinemaExtractionStrategy {
  readonly supportsMock = vi.fn(
    (_ctx: ExtractionContext): Promise<boolean> => Promise.resolve(true),
  );

  readonly extractMock: Mock<
    (ctx: ExtractionContext) => Promise<ExtractedProgramming>
  >;

  constructor(
    readonly layer: ExtractionLayer,
    result: (ctx: ExtractionContext) => Promise<ExtractedProgramming>,
  ) {
    super();
    this.extractMock = vi.fn(result);
  }

  supports(ctx: ExtractionContext): Promise<boolean> {
    return this.supportsMock(ctx);
  }

  extract(ctx: ExtractionContext): Promise<ExtractedProgramming> {
    return this.extractMock(ctx);
  }
}

function buildExtractor(
  strategies: CinemaExtractionStrategy[],
  enabledLayers = '',
): LayeredProgrammingExtractor {
  const configService = {
    get: vi.fn((key: string, defaultValue: unknown) =>
      key === 'CINEMA_EXTRACTION_LAYERS' ? enabledLayers : defaultValue,
    ),
  } as unknown as ConfigService;

  const quotaService = {
    checkAndIncrement: vi.fn(async () => ({
      allowed: true,
      currentCount: 1,
    })),
  } as unknown as CinemaCollectionQuotaService;

  return new LayeredProgrammingExtractor(
    strategies,
    new ProgrammingResultValidator(),
    configService,
    quotaService,
  );
}

describe('LayeredProgrammingExtractor', () => {
  it('returns the first layer whose result passes validation', async () => {
    const structured = new FakeStrategy('STRUCTURED_DATA', async () =>
      programming('Do JSON-LD'),
    );
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([structured, llm]).extract(context);

    expect(result.layer).toBe('STRUCTURED_DATA');
    expect(result.programming.films[0]?.title).toBe('Do JSON-LD');
    expect(llm.extractMock).not.toHaveBeenCalled();
  });

  it('falls through to the next layer when the result is invalid', async () => {
    const template = new FakeStrategy('TEMPLATE', async () => ({ films: [] }));
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([template, llm]).extract(context);

    expect(result.layer).toBe('LLM');
    expect(template.extractMock).toHaveBeenCalledOnce();
  });

  it('skips layers that do not support the context', async () => {
    const adapter = new FakeStrategy('SITE_ADAPTER', async () =>
      programming('Do adapter'),
    );
    adapter.supportsMock.mockResolvedValue(false);
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([adapter, llm]).extract(context);

    expect(result.layer).toBe('LLM');
    expect(adapter.extractMock).not.toHaveBeenCalled();
  });

  it('treats a throwing support check as unsupported', async () => {
    const adapter = new FakeStrategy('SITE_ADAPTER', async () =>
      programming('Do adapter'),
    );
    adapter.supportsMock.mockRejectedValue(new Error('boom'));
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([adapter, llm]).extract(context);

    expect(result.layer).toBe('LLM');
  });

  it('does not let an exception in one layer break the chain', async () => {
    const template = new FakeStrategy('TEMPLATE', async () => {
      throw new Error('selector blew up');
    });
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([template, llm]).extract(context);

    expect(result.layer).toBe('LLM');
  });

  it('rethrows the last error when no layer produced a valid result', async () => {
    const llm = new FakeStrategy('LLM', async () => {
      throw new AiProviderError('down', AI_PROVIDER_UNAVAILABLE_REASON);
    });

    await expect(buildExtractor([llm]).extract(context)).rejects.toBeInstanceOf(
      AiProviderError,
    );
  });

  it('throws a validation-reasoned error when every layer was rejected', async () => {
    const llm = new FakeStrategy('LLM', async () => ({ films: [] }));

    await expect(buildExtractor([llm]).extract(context)).rejects.toMatchObject({
      name: 'ProgrammingExtractionFailedError',
      reason: PROGRAMMING_VALIDATION_NO_FILMS,
    });
  });

  it('jumps straight to the LLM when forceLlm is set', async () => {
    const template = new FakeStrategy('TEMPLATE', async () =>
      programming('Do template'),
    );
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([template, llm]).extract({
      ...context,
      forceLlm: true,
    });

    expect(result.layer).toBe('LLM');
    expect(template.supportsMock).not.toHaveBeenCalled();
  });

  it('honours the enabled layers configuration', async () => {
    const structured = new FakeStrategy('STRUCTURED_DATA', async () =>
      programming('Do JSON-LD'),
    );
    const llm = new FakeStrategy('LLM', async () => programming('Do LLM'));

    const result = await buildExtractor([structured, llm], 'llm').extract(
      context,
    );

    expect(result.layer).toBe('LLM');
    expect(structured.supportsMock).not.toHaveBeenCalled();
  });

  it('exposes ProgrammingExtractionFailedError as the empty-chain failure', async () => {
    await expect(buildExtractor([]).extract(context)).rejects.toBeInstanceOf(
      ProgrammingExtractionFailedError,
    );
  });
});
