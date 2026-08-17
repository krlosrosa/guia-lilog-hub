import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, vi } from 'vitest';

import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import {
  TEMPLATE_DEFINITION_INVALID_REASON,
  TEMPLATE_RESOURCE_LIMIT_REASON,
  TemplateDefinitionInvalidError,
  TemplateResourceLimitError,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template.errors';
import type { ExtractionTemplateDefinition } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';
import {
  MAX_TEMPLATE_DEFINITION_BYTES,
  MAX_TEMPLATE_EXECUTION_MS,
  MAX_TEMPLATE_NODES_VISITED,
  MAX_TEMPLATE_SELECTOR_LENGTH,
  parseExtractionTemplateDefinition,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';

const weekStart = '2026-08-11';
const sourceUrl = 'https://cinema.example/programacao';

function baseDefinition(
  overrides: Partial<ExtractionTemplateDefinition> = {},
): ExtractionTemplateDefinition {
  return {
    schemaVersion: 1,
    filmContainer: { selector: '.film' },
    film: {
      title: { selector: '.title', transform: 'trim' },
    },
    sessionContainer: { selector: '.session' },
    session: {
      startTime: { selector: '.time', transform: 'time' },
      date: { selector: '.date', transform: 'date' },
    },
    ...overrides,
  };
}

describe('ExtractionTemplateInterpreter', () => {
  const interpreter = new ExtractionTemplateInterpreter();

  it('extracts nested film and session fields', () => {
    const html = `
      <div class="film">
        <span class="title">O Grande Filme</span>
        <span class="synopsis">Sinopse curta</span>
        <span class="duration">120</span>
        <div class="session">
          <span class="date">Segunda-feira</span>
          <span class="time">19:30</span>
          <span class="room">Sala 1</span>
          <span class="format">2D</span>
          <span class="price-full">R$ 24,00</span>
          <span class="price-half">R$ 12,00</span>
        </div>
      </div>
    `;

    const result = interpreter.interpret({
      html,
      weekStart,
      sourceUrl,
      definition: baseDefinition({
        film: {
          title: { selector: '.title', transform: 'trim' },
          synopsis: { selector: '.synopsis', transform: 'trim' },
          durationMinutes: { selector: '.duration', transform: 'int' },
        },
        session: {
          startTime: { selector: '.time', transform: 'time' },
          date: { selector: '.date', transform: 'date' },
          room: { selector: '.room', transform: 'trim' },
          format: { selector: '.format', transform: 'trim' },
          priceFull: { selector: '.price-full', transform: 'price' },
          priceHalf: { selector: '.price-half', transform: 'price' },
        },
      }),
    });

    expect(result.films).toEqual([
      {
        title: 'O Grande Filme',
        synopsis: 'Sinopse curta',
        durationMinutes: 120,
        ageRating: null,
        ticketUrl: null,
        posterUrl: null,
        sessions: [
          {
            date: '2026-08-11',
            startTime: '19:30',
            room: 'Sala 1',
            format: '2D',
            priceFullCents: 2400,
            priceHalfCents: 1200,
          },
        ],
      },
    ]);
  });

  it('returns empty films when film container is missing', () => {
    const result = interpreter.interpret({
      html: '<div><p>Sem filmes</p></div>',
      weekStart,
      sourceUrl,
      definition: baseDefinition(),
    });

    expect(result).toEqual({ films: [] });
  });

  it('returns null-backed optional fields when selectors do not match', () => {
    const result = interpreter.interpret({
      html: `
        <div class="film">
          <span class="title">Filme</span>
          <div class="session">
            <span class="date">2026-08-12</span>
            <span class="time">20:00</span>
          </div>
        </div>
      `,
      weekStart,
      sourceUrl,
      definition: baseDefinition({
        film: {
          title: { selector: '.title' },
          posterUrl: { selector: '.missing-poster', transform: 'absoluteUrl' },
        },
      }),
    });

    expect(result.films[0]?.posterUrl).toBeNull();
    expect(result.films[0]?.synopsis).toBeNull();
  });

  it('uses dayContainer date and ignores session.date when present', () => {
    const result = interpreter.interpret({
      html: `
        <div class="day">
          <span class="day-date">Quarta-feira</span>
          <div class="film">
            <span class="title">Filme A</span>
            <div class="session">
              <span class="date">Segunda-feira</span>
              <span class="time">21:00</span>
            </div>
          </div>
        </div>
      `,
      weekStart,
      sourceUrl,
      definition: baseDefinition({
        dayContainer: {
          selector: '.day',
          date: { selector: '.day-date', transform: 'date' },
        },
      }),
    });

    expect(result.films[0]?.sessions[0]?.date).toBe('2026-08-13');
  });

  it('requires session.date when dayContainer is absent', () => {
    const withDate = interpreter.interpret({
      html: `
        <div class="film">
          <span class="title">Filme A</span>
          <div class="session">
            <span class="date">2026-08-14</span>
            <span class="time">22:00</span>
          </div>
        </div>
      `,
      weekStart,
      sourceUrl,
      definition: baseDefinition(),
    });

    const withoutDate = interpreter.interpret({
      html: `
        <div class="film">
          <span class="title">Filme A</span>
          <div class="session">
            <span class="time">22:00</span>
          </div>
        </div>
      `,
      weekStart,
      sourceUrl,
      definition: baseDefinition({
        session: {
          startTime: { selector: '.time', transform: 'time' },
          date: { selector: '.date', transform: 'date' },
        },
      }),
    });

    expect(withDate.films[0]?.sessions).toHaveLength(1);
    expect(withoutDate.films[0]?.sessions).toHaveLength(0);
  });

  it('reads attribute values when attr is configured', () => {
    const result = interpreter.interpret({
      html: `
        <div class="film">
          <span class="title">Filme</span>
          <a class="ticket" href="/ingressos/filme">Comprar</a>
          <div class="session">
            <span class="date">2026-08-15</span>
            <span class="time">18:00</span>
          </div>
        </div>
      `,
      weekStart,
      sourceUrl: 'https://cinema.example/page',
      definition: baseDefinition({
        film: {
          title: { selector: '.title' },
          ticketUrl: {
            selector: '.ticket',
            attr: 'href',
            transform: 'absoluteUrl',
          },
        },
      }),
    });

    expect(result.films[0]?.ticketUrl).toBe('https://cinema.example/ingressos/filme');
  });

  it('throws TemplateDefinitionInvalidError for invalid definitions', () => {
    expect(() =>
      interpreter.interpret({
        html: '<div></div>',
        weekStart,
        sourceUrl,
        definition: { schemaVersion: 2 },
      }),
    ).toThrow(TemplateDefinitionInvalidError);

    try {
      interpreter.interpret({
        html: '<div></div>',
        weekStart,
        sourceUrl,
        definition: { schemaVersion: 2 },
      });
    } catch (error) {
      expect(error).toMatchObject({ reason: TEMPLATE_DEFINITION_INVALID_REASON });
    }
  });

  it('rejects unknown transforms at schema validation', () => {
    expect(() =>
      parseExtractionTemplateDefinition({
        schemaVersion: 1,
        filmContainer: { selector: '.film' },
        film: {
          title: { selector: '.title', transform: 'eval' },
        },
        sessionContainer: { selector: '.session' },
        session: {
          startTime: { selector: '.time' },
        },
      }),
    ).toThrow();
  });

  it('rejects selectors above the max length before execution', () => {
    const longSelector = 'a'.repeat(MAX_TEMPLATE_SELECTOR_LENGTH + 1);

    expect(() =>
      parseExtractionTemplateDefinition({
        schemaVersion: 1,
        filmContainer: { selector: longSelector },
        film: { title: { selector: '.title' } },
        sessionContainer: { selector: '.session' },
        session: { startTime: { selector: '.time' } },
      }),
    ).toThrow();
  });

  it('rejects definitions above max byte size', () => {
    const oversized = {
      schemaVersion: 1,
      filmContainer: { selector: '.film' },
      film: {
        title: { selector: '.title' },
        synopsis: { selector: '.x'.repeat(MAX_TEMPLATE_DEFINITION_BYTES) },
      },
      sessionContainer: { selector: '.session' },
      session: { startTime: { selector: '.time' } },
    };

    expect(() => parseExtractionTemplateDefinition(oversized)).toThrow(
      'TEMPLATE_DEFINITION_TOO_LARGE',
    );
  });

  it('throws TemplateResourceLimitError when node visit cap is exceeded', () => {
    const films = Array.from(
      { length: MAX_TEMPLATE_NODES_VISITED + 2 },
      (_, index) => `
        <div class="film">
          <span class="title">Filme ${index}</span>
          <div class="session">
            <span class="date">2026-08-12</span>
            <span class="time">19:00</span>
          </div>
        </div>`,
    ).join('');
    const html = `<div>${films}</div>`;
    const definition = baseDefinition();

    expect(() =>
      interpreter.interpret({ html, weekStart, sourceUrl, definition }),
    ).toThrow(TemplateResourceLimitError);

    try {
      interpreter.interpret({ html, weekStart, sourceUrl, definition });
    } catch (error) {
      expect(error).toMatchObject({
        reason: TEMPLATE_RESOURCE_LIMIT_REASON,
        limit: 'node_visit',
      });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('throws TemplateResourceLimitError when execution timeout is exceeded', () => {
    const html = `
      <div class="film">
        <span class="title">Filme</span>
        <div class="session">
          <span class="date">2026-08-12</span>
          <span class="time">19:00</span>
        </div>
      </div>
    `;

    let calls = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return 1_000;
      }
      return 1_000 + MAX_TEMPLATE_EXECUTION_MS + 1;
    });

    expect(() =>
      interpreter.interpret({
        html,
        weekStart,
        sourceUrl,
        definition: baseDefinition(),
      }),
    ).toThrow(TemplateResourceLimitError);
  });

  describe('transforms', () => {
    it.each([
      ['trim', '.raw', '  valor  ', 'valor', undefined],
      ['int', '.duration', '128 min', 128, 'durationMinutes'],
      ['time', '.time', '20h15', '20:15', 'startTime'],
      ['date', '.date', '14/08/2026', '2026-08-14', 'date'],
      ['price', '.price-full', 'R$ 32,50', 3250, 'priceFullCents'],
    ] as const)(
      'applies %s transform',
      (transform, selector, rawValue, expected, field) => {
        const html = `
          <div class="film">
            <span class="title">Filme</span>
            <span class="duration">${transform === 'int' ? rawValue : ''}</span>
            <div class="session">
              <span class="date">${transform === 'date' ? rawValue : '2026-08-12'}</span>
              <span class="time">${transform === 'time' ? rawValue : '19:00'}</span>
              <span class="price-full">${transform === 'price' ? rawValue : ''}</span>
              <span class="raw">${transform === 'trim' ? rawValue : ''}</span>
            </div>
          </div>
        `;

        const definition = baseDefinition({
          film: {
            title: { selector: '.title' },
            durationMinutes:
              transform === 'int'
                ? { selector, transform: 'int' }
                : undefined,
          },
          session: {
            startTime:
              transform === 'time'
                ? { selector, transform: 'time' }
                : { selector: '.time', transform: 'time' },
            date:
              transform === 'date'
                ? { selector, transform: 'date' }
                : { selector: '.date', transform: 'date' },
            priceFull:
              transform === 'price'
                ? { selector, transform: 'price' }
                : undefined,
          },
        });

        const result = interpreter.interpret({ html, weekStart, sourceUrl, definition });
        const session = result.films[0]?.sessions[0];
        const film = result.films[0];

        if (field === 'durationMinutes') {
          expect(film?.durationMinutes).toBe(expected);
          return;
        }

        if (field === 'priceFullCents') {
          expect(session?.priceFullCents).toBe(expected);
          return;
        }

        if (field === 'date' || field === 'startTime') {
          expect(session?.[field]).toBe(expected);
        }
      },
    );

    it('applies absoluteUrl transform', () => {
      const result = interpreter.interpret({
        html: `
          <div class="film">
            <span class="title">Filme</span>
            <img class="poster" src="/images/poster.jpg" alt="poster" />
            <div class="session">
              <span class="date">2026-08-12</span>
              <span class="time">19:00</span>
            </div>
          </div>
        `,
        weekStart,
        sourceUrl: 'https://cinema.example/agenda',
        definition: baseDefinition({
          film: {
            title: { selector: '.title' },
            posterUrl: {
              selector: '.poster',
              attr: 'src',
              transform: 'absoluteUrl',
            },
          },
        }),
      });

      expect(result.films[0]?.posterUrl).toBe('https://cinema.example/images/poster.jpg');
    });
  });

  it('matches gold fixture 01-table-layout with a hand-written template', () => {
    const goldDir = join(process.cwd(), 'test/cinema-extraction-gold/01-table-layout');
    const expected = JSON.parse(readFileSync(join(goldDir, 'expected.json'), 'utf8'));
    const html = `
      <div class="film">
        <span class="title">${expected.films[0]?.title}</span>
        ${expected.films[0]?.sessions
          .map(
            (session: {
              date: string;
              startTime: string;
              priceFullCents: number;
            }) => `
          <div class="session">
            <span class="date">${session.date}</span>
            <span class="time">${session.startTime}</span>
            <span class="price-full">R$ ${(session.priceFullCents / 100).toFixed(2).replace('.', ',')}</span>
          </div>`,
          )
          .join('')}
      </div>
    `;

    const result = interpreter.interpret({
      html,
      weekStart: expected.weekStart,
      sourceUrl,
      definition: baseDefinition({
        session: {
          startTime: { selector: '.time', transform: 'time' },
          date: { selector: '.date', transform: 'date' },
          priceFull: { selector: '.price-full', transform: 'price' },
        },
      }),
    });

    expect(result).toEqual({
      films: expected.films.map((film: (typeof expected.films)[number]) => ({
        title: film.title,
        synopsis: null,
        durationMinutes: null,
        ageRating: null,
        ticketUrl: film.ticketUrl ?? null,
        posterUrl: null,
        sessions: film.sessions.map((session: (typeof film.sessions)[number]) => ({
          date: session.date,
          startTime: session.startTime,
          room: session.room ?? null,
          format: session.format ?? null,
          priceFullCents: session.priceFullCents ?? null,
          priceHalfCents: session.priceHalfCents ?? null,
        })),
      })),
    });
  });
});

describe('parseExtractionTemplateDefinition', () => {
  it('parses a valid definition', () => {
    const parsed = parseExtractionTemplateDefinition({
      schemaVersion: 1,
      filmContainer: { selector: '.film' },
      film: { title: { selector: '.title' } },
      sessionContainer: { selector: '.session' },
      session: { startTime: { selector: '.time' } },
    });

    expect(parsed.schemaVersion).toBe(1);
  });
});
