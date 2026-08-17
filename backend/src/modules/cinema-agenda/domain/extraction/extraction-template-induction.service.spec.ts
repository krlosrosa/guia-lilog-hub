import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';

import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';

const weekStart = '2026-08-10';
const sourceUrl = 'https://cinema.example.com/programacao';

function buildProgrammingHtml(): string {
  return `
    <div class="programming">
      <div class="film-card">
        <h2 class="film-title">Filme A</h2>
        <p class="synopsis">Sinopse A</p>
        <div class="session-row">
          <span class="session-time">19:00</span>
          <span class="session-date">Segunda-feira</span>
        </div>
        <div class="session-row">
          <span class="session-time">21:30</span>
          <span class="session-date">Segunda-feira</span>
        </div>
      </div>
      <div class="film-card">
        <h2 class="film-title">Filme B</h2>
        <p class="synopsis">Sinopse B</p>
        <div class="session-row">
          <span class="session-time">20:00</span>
          <span class="session-date">Terça-feira</span>
        </div>
      </div>
    </div>
  `;
}

function buildProgramming(): ExtractedProgramming {
  return {
    films: [
      {
        title: 'Filme A',
        synopsis: 'Sinopse A',
        durationMinutes: null,
        ageRating: null,
        ticketUrl: null,
        posterUrl: null,
        sessions: [
          {
            date: '2026-08-10',
            startTime: '19:00',
            room: null,
            format: null,
            priceFullCents: null,
            priceHalfCents: null,
          },
          {
            date: '2026-08-10',
            startTime: '21:30',
            room: null,
            format: null,
            priceFullCents: null,
            priceHalfCents: null,
          },
        ],
      },
      {
        title: 'Filme B',
        synopsis: 'Sinopse B',
        durationMinutes: null,
        ageRating: null,
        ticketUrl: null,
        posterUrl: null,
        sessions: [
          {
            date: '2026-08-11',
            startTime: '20:00',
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

describe('ExtractionTemplateInductionService', () => {
  let service: ExtractionTemplateInductionService;

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        ExtractionTemplateInductionService,
        ExtractionTemplateInterpreter,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, defaultValue: number) => defaultValue),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(ExtractionTemplateInductionService);
  });

  it('induces a template with high self-check score from structured HTML', () => {
    const result = service.induce({
      html: buildProgrammingHtml(),
      sourceUrl,
      weekStart,
      programming: buildProgramming(),
    });

    expect(result).not.toBeNull();
    expect(result!.selfCheckScore).toBeGreaterThanOrEqual(0.9);
    expect(result!.filmsCount).toBe(2);
    expect(result!.sessionsCount).toBe(3);
    expect(result!.definition.filmContainer.selector).toBe('.film-card');
    expect(result!.definition.sessionContainer.selector).toBe('.session-row');
  });

  it('returns null when there is only one film', () => {
    const programming = buildProgramming();
    programming.films = [programming.films[0]!];

    const result = service.induce({
      html: buildProgrammingHtml(),
      sourceUrl,
      weekStart,
      programming,
    });

    expect(result).toBeNull();
  });

  it('returns null when there is only one session in total', () => {
    const programming = buildProgramming();
    programming.films = [
      programming.films[0]!,
      {
        ...programming.films[1]!,
        sessions: [],
      },
    ];
    programming.films[0]!.sessions = [programming.films[0]!.sessions[0]!];

    const result = service.induce({
      html: buildProgrammingHtml(),
      sourceUrl,
      weekStart,
      programming,
    });

    expect(result).toBeNull();
  });

  it('returns null when self-check score is below proposal threshold', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ExtractionTemplateInductionService,
        ExtractionTemplateInterpreter,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string, defaultValue: unknown) =>
              key === 'CINEMA_TEMPLATE_MIN_SELF_CHECK_PROPOSAL' ? 1.01 : defaultValue,
            ),
          },
        },
      ],
    }).compile();

    const strictService = moduleRef.get(ExtractionTemplateInductionService);
    const result = strictService.induce({
      html: buildProgrammingHtml(),
      sourceUrl,
      weekStart,
      programming: buildProgramming(),
    });

    expect(result).toBeNull();
  });
});
