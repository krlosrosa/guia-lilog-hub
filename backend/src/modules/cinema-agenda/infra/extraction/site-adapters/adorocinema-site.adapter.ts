import { Injectable, Logger } from '@nestjs/common';

import { parseAdorocinemaTheaterUrl } from '~/modules/cinema-agenda/domain/adorocinema-url.util';
import type {
  ExtractedFilm,
  ExtractedProgramming,
  ExtractedSession,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { normalizeExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { normalizeHttpUrl } from '~/modules/cinema-agenda/domain/cinema-url.util';
import { addDaysToIsoDate } from '~/modules/cinema-agenda/domain/cinema-week.util';
import type { ExtractionContext } from '~/modules/cinema-agenda/domain/extraction/cinema-extraction-strategy.port';
import {
  AdorocinemaShowtimesClient,
  type AdorocinemaMovieResult,
  type AdorocinemaShowtime,
} from '~/modules/cinema-agenda/infra/extraction/site-adapters/adorocinema-showtimes.client';
import { SiteProgrammingAdapter } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-programming-adapter.port';

const ADOROCINEMA_HOST = 'adorocinema.com';

const PROGRAMMING_SIGNAL_PATTERNS = [
  /\/programacao\/cinema-/i,
  /showtimes/i,
  /shwt_date=/i,
] as const;

const PROJECTION_LABELS: Record<string, string> = {
  DIGITAL: 'Digital',
  '3D': '3D',
  IMAX: 'IMAX',
};

function parseRuntimeMinutes(runtime: string | null | undefined): number | null {
  if (!runtime?.trim()) {
    return null;
  }

  const hoursMatch = runtime.match(/(\d+)\s*h/i);
  const minutesMatch = runtime.match(/(\d+)\s*min/i);
  const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
  const minutes = minutesMatch ? Number(minutesMatch[1]) : 0;
  const total = hours * 60 + minutes;

  return total > 0 ? total : null;
}

function readTheaterAgeRating(movie: AdorocinemaMovieResult['movie']): string | null {
  for (const release of movie.releases ?? []) {
    const tagTypes = release.releaseTags?.tagTypes ?? [];
    if (!tagTypes.includes('THEATER')) {
      continue;
    }

    const code = release.certificate?.code?.trim();
    if (code) {
      return code;
    }

    const label = release.certificate?.label?.trim();
    if (label) {
      return label.length <= 32 ? label : label.slice(0, 32);
    }
  }

  return null;
}

function readDiffusionLabel(diffusionVersion: string | null | undefined): string {
  switch (diffusionVersion) {
    case 'DUBBED':
      return 'Dublado';
    case 'ORIGINAL':
      return 'Legendado';
    default:
      return 'Original';
  }
}

function readProjectionLabel(projection: string[] | null | undefined): string | null {
  const primary = projection?.[0];
  if (!primary) {
    return null;
  }

  return PROJECTION_LABELS[primary] ?? primary;
}

function buildSessionFormat(showtime: AdorocinemaShowtime): string | null {
  const version = readDiffusionLabel(showtime.diffusionVersion);
  const projection = readProjectionLabel(showtime.projection);

  if (projection) {
    return `${version} · ${projection}`;
  }

  return version;
}

function pickTicketUrl(showtimes: AdorocinemaShowtime[]): string | null {
  const urls: Array<{ provider: string; url: string }> = [];

  for (const showtime of showtimes) {
    for (const ticketing of showtime.data?.ticketing ?? []) {
      const provider = ticketing.provider?.toLowerCase() ?? '';
      for (const url of ticketing.urls ?? []) {
        if (url) {
          urls.push({ provider, url });
        }
      }
    }
  }

  for (const provider of ['velox', 'relay'] as const) {
    const match = urls.find((entry) => entry.provider === provider);
    if (match) {
      const normalized = normalizeHttpUrl(match.url);
      if (normalized) {
        return normalized;
      }
    }
  }

  for (const entry of urls) {
    const normalized = normalizeHttpUrl(entry.url);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function flattenShowtimes(
  grouped: AdorocinemaMovieResult['showtimes'],
): AdorocinemaShowtime[] {
  return [
    ...(grouped.dubbed ?? []),
    ...(grouped.original ?? []),
    ...(grouped.local ?? []),
  ];
}

function mapShowtimeToSession(showtime: AdorocinemaShowtime): ExtractedSession | null {
  const startsAt = showtime.startsAt?.trim();
  if (!startsAt) {
    return null;
  }

  const [date, timePart] = startsAt.split('T');
  const startTime = timePart?.slice(0, 5);
  if (!date || !startTime) {
    return null;
  }

  return {
    date,
    startTime,
    room: null,
    format: buildSessionFormat(showtime),
    priceFullCents: null,
    priceHalfCents: null,
  };
}

function sessionSortKey(session: ExtractedSession): string {
  return `${session.date}T${session.startTime}`;
}

function mergeFilm(
  target: ExtractedFilm,
  incoming: ExtractedFilm,
): ExtractedFilm {
  const sessionsByKey = new Map<string, ExtractedSession>();

  for (const session of [...target.sessions, ...incoming.sessions]) {
    sessionsByKey.set(sessionSortKey(session), session);
  }

  return {
    title: target.title,
    synopsis: target.synopsis ?? incoming.synopsis,
    durationMinutes: target.durationMinutes ?? incoming.durationMinutes,
    ageRating: target.ageRating ?? incoming.ageRating,
    ticketUrl: target.ticketUrl ?? incoming.ticketUrl,
    posterUrl: target.posterUrl ?? incoming.posterUrl,
    sessions: [...sessionsByKey.values()].sort((left, right) =>
      sessionSortKey(left).localeCompare(sessionSortKey(right)),
    ),
  };
}

function mapMovieResult(result: AdorocinemaMovieResult): ExtractedFilm {
  const showtimes = flattenShowtimes(result.showtimes);
  const sessions = showtimes
    .map(mapShowtimeToSession)
    .filter((session): session is ExtractedSession => session !== null);

  return {
    title: result.movie.title.trim(),
    synopsis: result.movie.synopsis?.trim() || null,
    durationMinutes: parseRuntimeMinutes(result.movie.runtime),
    ageRating: readTheaterAgeRating(result.movie),
    ticketUrl: pickTicketUrl(showtimes),
    posterUrl: result.movie.poster?.url?.trim() || null,
    sessions,
  };
}

@Injectable()
export class AdorocinemaSiteAdapter extends SiteProgrammingAdapter {
  private readonly logger = new Logger(AdorocinemaSiteAdapter.name);

  readonly host = ADOROCINEMA_HOST;

  constructor(private readonly showtimesClient: AdorocinemaShowtimesClient) {
    super();
  }

  hasProgrammingSignals(html: string): boolean {
    return PROGRAMMING_SIGNAL_PATTERNS.some((pattern) => pattern.test(html));
  }

  async extract(context: ExtractionContext): Promise<ExtractedProgramming> {
    const parsedUrl = parseAdorocinemaTheaterUrl(context.sourceUrl);
    if (!parsedUrl.ok) {
      return { films: [] };
    }

    const filmsByInternalId = new Map<number, ExtractedFilm>();

    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      const date = addDaysToIsoDate(context.weekStart, dayOffset);

      try {
        const day = await this.showtimesClient.fetchDay(
          parsedUrl.theaterCode,
          date,
        );

        if (!day.hasSessions) {
          continue;
        }

        for (const result of day.results) {
          const mapped = mapMovieResult(result);
          const existing = filmsByInternalId.get(result.movie.internalId);

          if (existing) {
            filmsByInternalId.set(
              result.movie.internalId,
              mergeFilm(existing, mapped),
            );
          } else {
            filmsByInternalId.set(result.movie.internalId, mapped);
          }
        }
      } catch (error) {
        this.logger.warn(
          `AdoroCinema day fetch failed for ${parsedUrl.theaterCode} ${date}: ${
            error instanceof Error ? error.message : 'unknown'
          }`,
        );
      }
    }

    return normalizeExtractedProgramming({
      films: [...filmsByInternalId.values()],
    });
  }
}

export const __testingOnlyMapMovieResult = mapMovieResult;
