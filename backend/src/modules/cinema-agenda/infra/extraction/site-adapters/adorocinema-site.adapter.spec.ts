import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  AdorocinemaShowtimesClient,
  type AdorocinemaDayResult,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-showtimes.client';
import {
  AdorocinemaSiteAdapter,
  __testingOnlyMapMovieResult,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-site.adapter';

const fixturePath = join(
  process.cwd(),
  'src/modules/cinema-agenda/infra/extraction/site-adapters/fixtures/sample-showtimes-F0889-2026-08-16.json',
);

const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));

describe('AdorocinemaSiteAdapter', () => {
  it('maps fixture movie to ExtractedProgramming fields', () => {
    const mapped = __testingOnlyMapMovieResult(fixture.results[0]);

    expect(mapped.title).toBe('Patrulha Canina: Uma Aventura Dino');
    expect(mapped.durationMinutes).toBe(88);
    expect(mapped.ageRating).toBe('6');
    expect(mapped.ticketUrl).toContain('veloxtickets.com');
    expect(mapped.ticketUrl).not.toContain(' ');
    expect(mapped.sessions[0]).toMatchObject({
      date: '2026-08-16',
      startTime: '14:00',
      room: null,
      priceFullCents: null,
      priceHalfCents: null,
      format: 'Dublado · Digital',
    });
  });

  it('normalizes relay ticket URLs that contain unencoded spaces', () => {
    const mapped = __testingOnlyMapMovieResult({
      ...fixture.results[0],
      showtimes: {
        dubbed: [
          {
            ...fixture.results[0].showtimes.dubbed[0],
            data: {
              ticketing: [
                {
                  provider: 'relay',
                  urls: [
                    'https://relay.mvtx.us/ticketing/dbz?code_theater=F0070&code=Premium;Nacional; Original',
                  ],
                },
              ],
            },
          },
        ],
        original: [],
        local: [],
      },
    });

    expect(mapped.ticketUrl).toBe(
      'https://relay.mvtx.us/ticketing/dbz?code_theater=F0070&code=Premium;Nacional;%20Original',
    );
  });

  it('aggregates seven days and deduplicates by internalId', async () => {
    const fetchDay = vi.fn(async (theaterCode: string, date: string) => {
      expect(theaterCode).toBe('F0889');

      if (date === '2026-08-16') {
        return {
          date,
          hasSessions: true,
          results: fixture.results.slice(0, 1),
        } satisfies AdorocinemaDayResult;
      }

      if (date === '2026-08-17') {
        return {
          date,
          hasSessions: true,
          results: [
            {
              ...fixture.results[0],
              showtimes: {
                dubbed: [
                  {
                    startsAt: '2026-08-17T15:00:00',
                    diffusionVersion: 'DUBBED',
                    projection: ['DIGITAL'],
                    data: fixture.results[0].showtimes.dubbed[0].data,
                  },
                ],
                original: [],
                local: [],
              },
            },
          ],
        } satisfies AdorocinemaDayResult;
      }

      return { date, hasSessions: false, results: [] };
    });

    const adapter = new AdorocinemaSiteAdapter({
      fetchDay,
    } as unknown as AdorocinemaShowtimesClient);

    const programming = await adapter.extract({
      html: '',
      sourceUrl: 'https://www.adorocinema.com/programacao/cinema-F0889/',
      weekStart: '2026-08-10',
      cinemaId: 'cinema-1',
      cityId: 'city-1',
      forceLlm: false,
      quotaPreDebited: false,
    });

    expect(programming.films).toHaveLength(1);
    expect(programming.films[0]?.sessions.length).toBeGreaterThan(1);
    expect(fetchDay).toHaveBeenCalledTimes(7);
  });

  it('detects programming signals in HTML', () => {
    const adapter = new AdorocinemaSiteAdapter({} as AdorocinemaShowtimesClient);

    expect(
      adapter.hasProgrammingSignals(
        '<a href="/programacao/cinema-F0889/">Programação</a>',
      ),
    ).toBe(true);
    expect(adapter.hasProgrammingSignals('<html></html>')).toBe(false);
  });
});
