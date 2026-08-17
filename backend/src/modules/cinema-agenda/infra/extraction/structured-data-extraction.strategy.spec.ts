import { ProgrammingResultValidator } from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { EmbeddedJsonReader } from '~/modules/cinema-agenda/infra/extraction/readers/embedded-json.reader';
import { JsonLdReader } from '~/modules/cinema-agenda/infra/extraction/readers/json-ld.reader';
import { StructuredDataExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/structured-data-extraction.strategy';

describe('StructuredDataExtractionStrategy', () => {
  const strategy = new StructuredDataExtractionStrategy(
    new JsonLdReader(),
    new EmbeddedJsonReader(),
    new ProgrammingNormalizerService(),
    new ProgrammingResultValidator(),
  );
  const weekStart = '2026-08-10';

  it('supports and extracts programming from JSON-LD without calling the LLM layer', async () => {
    const html = `<script type="application/ld+json">
      {
        "@type": "ScreeningEvent",
        "startDate": "2026-08-12T19:30:00-03:00",
        "workPresented": { "@type": "Movie", "name": "Filme JSON-LD" }
      }
    </script>`;

    const context = {
      html,
      sourceUrl: 'https://cinema.example/programacao',
      weekStart,
      cinemaId: 'cinema-1',
      forceLlm: false,
    };

    await expect(strategy.supports(context)).resolves.toBe(true);

    const result = await strategy.extract(context);

    expect(result.films[0]?.title).toBe('Filme JSON-LD');
    expect(result.films[0]?.sessions[0]).toMatchObject({
      date: '2026-08-12',
      startTime: '19:30',
    });
  });

  it('returns false from supports when no structured sessions exist', async () => {
    const context = {
      html: '<html><body><p>Sem dados estruturados</p></body></html>',
      sourceUrl: 'https://cinema.example/programacao',
      weekStart,
      cinemaId: 'cinema-1',
      forceLlm: false,
    };

    await expect(strategy.supports(context)).resolves.toBe(false);
  });

  it('passes validation for extracted structured programming', async () => {
    const html = `<script type="application/ld+json">
      {
        "@type": "ScreeningEvent",
        "startDate": "2026-08-12T19:30:00-03:00",
        "workPresented": { "@type": "Movie", "name": "Filme JSON-LD" }
      }
    </script>`;

    const result = await strategy.extract({
      html,
      sourceUrl: 'https://cinema.example/programacao',
      weekStart,
      cinemaId: 'cinema-1',
      forceLlm: false,
    });

    expect(
      new ProgrammingResultValidator().validate(result, weekStart),
    ).toEqual({ valid: true });
  });
});
