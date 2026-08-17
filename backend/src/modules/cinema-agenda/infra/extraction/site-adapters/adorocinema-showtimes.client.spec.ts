import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CINEMA_FETCH_URL_UNREACHABLE_REASON } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import {
  ADOROCINEMA_SHOWTIMES_NO_SESSIONS_MESSAGE,
  AdorocinemaShowtimesClient,
  AdorocinemaShowtimesFetchError,
  __testingOnlyBuildShowtimesUrl,
  __testingOnlyParseShowtimesResponse,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-showtimes.client';

const fixturePath = join(
  process.cwd(),
  'src/modules/cinema-agenda/infra/extraction/site-adapters/fixtures/sample-showtimes-F0889-2026-08-16.json',
);

const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));

describe('AdorocinemaShowtimesClient', () => {
  it('builds showtimes URLs with optional pagination', () => {
    expect(__testingOnlyBuildShowtimesUrl('F0889', '2026-08-16')).toBe(
      'https://www.adorocinema.com/_/showtimes/theater-F0889/d-2026-08-16/',
    );
    expect(__testingOnlyBuildShowtimesUrl('F0889', '2026-08-16', 2)).toBe(
      'https://www.adorocinema.com/_/showtimes/theater-F0889/d-2026-08-16/?page=2',
    );
  });

  it('parses fixture payload with sessions', () => {
    const parsed = __testingOnlyParseShowtimesResponse(fixture);
    expect(parsed.hasSessions).toBe(true);
    expect(parsed.results.length).toBeGreaterThan(0);
    expect(parsed.totalPages).toBe(1);
  });

  it('treats no.showtime.error as empty day', () => {
    const parsed = __testingOnlyParseShowtimesResponse({
      error: true,
      message: ADOROCINEMA_SHOWTIMES_NO_SESSIONS_MESSAGE,
      results: [],
    });

    expect(parsed).toEqual({
      hasSessions: false,
      results: [],
      totalPages: 1,
    });
  });

  it('rejects unexpected JSON shape', () => {
    expect(() => __testingOnlyParseShowtimesResponse({ foo: 'bar' })).toThrow(
      AdorocinemaShowtimesFetchError,
    );
  });

  it('skips orphan showtime rows without movie metadata', () => {
    const parsed = __testingOnlyParseShowtimesResponse({
      error: false,
      results: [
        {
          movie: {
            internalId: 1000033448,
            title: 'Colegas e o Herdeiro',
          },
          showtimes: { dubbed: [], original: [], local: [] },
        },
        {
          movie: null,
          showtimes: {
            dubbed: [{ startsAt: '2026-08-17T18:30:00', diffusionVersion: 'DUBBED' }],
            original: [],
            local: [],
          },
        },
      ],
    });

    expect(parsed.hasSessions).toBe(true);
    expect(parsed.results).toHaveLength(1);
    expect(parsed.results[0]?.movie.title).toBe('Colegas e o Herdeiro');
  });

  it('fetchDay aggregates paginated responses', async () => {
    const fetchJson = vi.fn(async (url: string) => {
      if (url.includes('page=2')) {
        return {
          ok: true as const,
          data: {
            error: false,
            results: [
              {
                movie: {
                  internalId: 999,
                  title: 'Página 2',
                },
                showtimes: { dubbed: [], original: [], local: [] },
              },
            ],
            pagination: { page: 2, totalPages: 2 },
          },
          finalUrl: url,
        };
      }

      return {
        ok: true as const,
        data: {
          error: false,
          results: fixture.results.slice(0, 1),
          pagination: { page: 1, totalPages: 2 },
        },
        finalUrl: url,
      };
    });

    const client = new AdorocinemaShowtimesClient({
      fetchJson,
    } as unknown as SafeHtmlFetcherPort);

    const day = await client.fetchDay('F0889', '2026-08-16');

    expect(day.hasSessions).toBe(true);
    expect(day.results).toHaveLength(2);
    expect(fetchJson).toHaveBeenCalledTimes(2);
  });

  it('fetchDay returns empty day without throwing', async () => {
    const client = new AdorocinemaShowtimesClient({
      fetchJson: vi.fn(async () => ({
        ok: true as const,
        data: {
          error: true,
          message: ADOROCINEMA_SHOWTIMES_NO_SESSIONS_MESSAGE,
          results: [],
        },
        finalUrl: 'https://example.com',
      })),
    } as unknown as SafeHtmlFetcherPort);

    await expect(client.fetchDay('F0889', '2026-08-16')).resolves.toEqual({
      date: '2026-08-16',
      hasSessions: false,
      results: [],
    });
  });

  it('propagates fetch failures', async () => {
    const client = new AdorocinemaShowtimesClient({
      fetchJson: vi.fn(async () => ({
        ok: false as const,
        reason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
      })),
    } as unknown as SafeHtmlFetcherPort);

    await expect(client.fetchDay('F0889', '2026-08-16')).rejects.toMatchObject({
      reason: 'FETCH_FAILED',
      fetchReason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
    });
  });
});
