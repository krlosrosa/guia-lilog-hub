import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { TemplateExtractionStrategy } from '~/modules/cinema-agenda/infra/extraction/template-extraction.strategy';
import { InMemoryExtractionTemplateRepository } from '~/testing/in-memory-extraction-template.repository';

const validDefinition = {
  schemaVersion: 1 as const,
  filmContainer: { selector: '.film' },
  film: { title: { selector: '.title', transform: 'trim' as const } },
  sessionContainer: { selector: '.session' },
  session: {
    startTime: { selector: '.time', transform: 'time' as const },
    date: { selector: '.date', transform: 'date' as const },
  },
};

describe('TemplateExtractionStrategy', () => {
  const weekStart = '2026-08-11';
  const cinemaId = 'cinema-1';
  const sourceUrl = 'https://cinema.example/agenda';
  const interpreter = new ExtractionTemplateInterpreter();
  const normalizer = new ProgrammingNormalizerService();

  it('returns supports=false when cinema has no active template', async () => {
    const repository = new InMemoryExtractionTemplateRepository();
    const strategy = new TemplateExtractionStrategy(
      repository,
      interpreter,
      normalizer,
    );

    await expect(
      strategy.supports({
        html: '<div></div>',
        sourceUrl,
        weekStart,
        cinemaId,
        forceLlm: false,
      }),
    ).resolves.toBe(false);
  });

  it('returns supports=false when cinema only has a PROPOSED template', async () => {
    const repository = new InMemoryExtractionTemplateRepository();
    await repository.createProposedVersion({
      cinemaId,
      host: 'cinema.example',
      definition: validDefinition,
      selfCheckScore: 0.8,
    });

    const strategy = new TemplateExtractionStrategy(
      repository,
      interpreter,
      normalizer,
    );

    await expect(
      strategy.supports({
        html: '<div></div>',
        sourceUrl,
        weekStart,
        cinemaId,
        forceLlm: false,
      }),
    ).resolves.toBe(false);
  });

  it('extracts programming from the active template definition', async () => {
    const repository = new InMemoryExtractionTemplateRepository(
      await new InMemoryExtractionTemplateRepository().createActiveVersion({
        cinemaId,
        host: 'cinema.example',
        definition: validDefinition,
        selfCheckScore: 0.95,
      }),
    );
    const strategy = new TemplateExtractionStrategy(
      repository,
      interpreter,
      normalizer,
    );

    const programming = await strategy.extract({
      html: `
        <div class="film">
          <span class="title">Filme A</span>
          <div class="session">
            <span class="date">2026-08-12</span>
            <span class="time">20:00</span>
          </div>
        </div>
      `,
      sourceUrl,
      weekStart,
      cinemaId,
      forceLlm: false,
    });

    expect(programming.films).toHaveLength(1);
    expect(programming.films[0]?.sessions[0]).toMatchObject({
      date: '2026-08-12',
      startTime: '20:00',
    });
  });

  it('returns empty programming when template disappears between support and extract', async () => {
    const repository = new InMemoryExtractionTemplateRepository();
    const strategy = new TemplateExtractionStrategy(
      repository,
      interpreter,
      normalizer,
    );

    const programming = await strategy.extract({
      html: '<div></div>',
      sourceUrl,
      weekStart,
      cinemaId,
      forceLlm: false,
    });

    expect(programming).toEqual({ films: [] });
  });
});
