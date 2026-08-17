import {
  compareCinemaExtractionGold,
  compareProgrammingParity,
  mergeGoldComparisonResults,
  type CinemaGoldExpectedFixture,
} from '~/modules/cinema-agenda/domain/cinema-extraction-gold.comparator';
import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';

const weekStart = '2026-08-11';

const expectedFixture: CinemaGoldExpectedFixture = {
  weekStart,
  films: [
    {
      title: 'Filme Alpha',
      ticketUrl: 'https://ingressos.example/alpha',
      sessions: [
        {
          date: '2026-08-11',
          startTime: '19:30',
          priceFullCents: 2400,
          priceHalfCents: 1200,
        },
      ],
    },
  ],
};

describe('compareCinemaExtractionGold', () => {
  it('counts perfect match as 100% accuracy with zero hallucinations', () => {
    const actual: ExtractedProgramming = {
      films: [
        {
          title: 'Filme Alpha',
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: 'https://ingressos.example/alpha',
          posterUrl: null,
          sessions: [
            {
              date: '2026-08-11',
              startTime: '19:30',
              room: null,
              format: null,
              priceFullCents: 2400,
              priceHalfCents: 1200,
            },
          ],
        },
      ],
    };

    const result = compareCinemaExtractionGold(actual, expectedFixture, 'fixture-a');

    expect(result.accuracy).toBe(1);
    expect(result.hallucinations).toBe(0);
    expect(result.failures).toHaveLength(0);
  });

  it('flags hallucinated price when expected is null', () => {
    const expected: CinemaGoldExpectedFixture = {
      weekStart,
      films: [
        {
          title: 'Filme Beta',
          sessions: [
            {
              date: '2026-08-12',
              startTime: '20:00',
              priceFullCents: null,
            },
          ],
        },
      ],
    };

    const actual: ExtractedProgramming = {
      films: [
        {
          title: 'Filme Beta',
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: null,
          posterUrl: null,
          sessions: [
            {
              date: '2026-08-12',
              startTime: '20:00',
              room: null,
              format: null,
              priceFullCents: 3000,
              priceHalfCents: null,
            },
          ],
        },
      ],
    };

    const result = compareCinemaExtractionGold(actual, expected, 'fixture-b');

    expect(result.hallucinations).toBeGreaterThan(0);
    expect(result.byField.priceFullCents.matched).toBe(0);
  });

  it('treats unexpected films as hallucinations for empty expected programming', () => {
    const expected: CinemaGoldExpectedFixture = { weekStart, films: [] };
    const actual: ExtractedProgramming = {
      films: [
        {
          title: 'Invented Film',
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: null,
          posterUrl: null,
          sessions: [
            {
              date: '2026-08-11',
              startTime: '18:00',
              room: null,
              format: null,
              priceFullCents: null,
              priceHalfCents: null,
            },
          ],
        },
      ],
    };

    const result = compareCinemaExtractionGold(actual, expected, 'js-empty');

    expect(result.hallucinations).toBeGreaterThan(0);
    expect(result.accuracy).toBeLessThan(1);
  });
});

describe('compareProgrammingParity', () => {
  it('reports perfect parity when template replay matches LLM reference', () => {
    const programming: ExtractedProgramming = {
      films: [
        {
          title: 'Filme Alpha',
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: null,
          posterUrl: null,
          sessions: [
            {
              date: '2026-08-11',
              startTime: '19:30',
              room: null,
              format: null,
              priceFullCents: 2400,
              priceHalfCents: null,
            },
          ],
        },
      ],
    };

    const result = compareProgrammingParity(
      programming,
      programming,
      'fixture-parity',
      weekStart,
    );

    expect(result.accuracy).toBe(1);
    expect(result.hallucinations).toBe(0);
    expect(result.failures.some((failure) => failure.includes('[induction parity]'))).toBe(
      false,
    );
  });
});

describe('mergeGoldComparisonResults', () => {
  it('aggregates field metrics across fixtures', () => {
    const first = compareCinemaExtractionGold(
      { films: [] },
      { weekStart, films: [] },
      'one',
    );
    const second = compareCinemaExtractionGold(
      { films: [] },
      { weekStart, films: [] },
      'two',
    );

    const merged = mergeGoldComparisonResults([first, second]);

    expect(merged.hallucinations).toBe(0);
    expect(merged.accuracy).toBe(1);
  });
});
