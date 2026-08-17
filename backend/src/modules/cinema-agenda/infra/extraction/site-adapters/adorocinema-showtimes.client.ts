import { Injectable } from '@nestjs/common';

import type { CinemaFetchFailureReason } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

export const ADOROCINEMA_BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36';

export const ADOROCINEMA_SHOWTIMES_NO_SESSIONS_MESSAGE = 'no.showtime.error';

export type AdorocinemaMovieResult = {
  movie: {
    internalId: number;
    title: string;
    synopsis?: string | null;
    runtime?: string | null;
    poster?: { url?: string | null } | null;
    releases?: Array<{
      certificate?: { code?: string | null; label?: string | null } | null;
      releaseTags?: { tagTypes?: string[] | null } | null;
    }> | null;
  };
  showtimes: {
    dubbed?: AdorocinemaShowtime[] | null;
    original?: AdorocinemaShowtime[] | null;
    local?: AdorocinemaShowtime[] | null;
  };
};

export type AdorocinemaShowtime = {
  startsAt: string;
  diffusionVersion?: string | null;
  projection?: string[] | null;
  data?: {
    ticketing?: Array<{
      provider?: string | null;
      urls?: string[] | null;
    }> | null;
  } | null;
};

export type AdorocinemaDayResult = {
  date: string;
  hasSessions: boolean;
  results: AdorocinemaMovieResult[];
};

export class AdorocinemaShowtimesFetchError extends Error {
  constructor(
    readonly reason: 'CONTENT_UNRECOGNIZED' | 'FETCH_FAILED',
    readonly fetchReason?: CinemaFetchFailureReason,
  ) {
    super(reason);
  }
}

type ShowtimesApiResponse = {
  error?: boolean;
  message?: string | null;
  results?: unknown;
  pagination?: {
    page?: number;
    totalPages?: number;
  } | null;
};

function buildShowtimesUrl(
  theaterCode: string,
  date: string,
  page = 1,
): string {
  const base = `https://www.adorocinema.com/_/showtimes/theater-${theaterCode}/d-${date}/`;
  if (page <= 1) {
    return base;
  }

  const url = new URL(base);
  url.searchParams.set('page', String(page));
  return url.href;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isMovieResult(value: unknown): value is AdorocinemaMovieResult {
  if (!isRecord(value)) {
    return false;
  }

  const movie = value.movie;
  const showtimes = value.showtimes;
  if (!isRecord(movie) || typeof movie.internalId !== 'number') {
    return false;
  }

  if (typeof movie.title !== 'string') {
    return false;
  }

  return isRecord(showtimes);
}

function validateShowtimesPayload(data: unknown): AdorocinemaMovieResult[] {
  if (!isRecord(data)) {
    throw new AdorocinemaShowtimesFetchError('CONTENT_UNRECOGNIZED');
  }

  const results = data.results;
  if (!Array.isArray(results)) {
    throw new AdorocinemaShowtimesFetchError('CONTENT_UNRECOGNIZED');
  }

  const validResults: AdorocinemaMovieResult[] = [];
  for (const item of results) {
    if (isMovieResult(item)) {
      validResults.push(item);
    }
  }

  return validResults;
}

function parseShowtimesResponse(data: unknown): {
  hasSessions: boolean;
  results: AdorocinemaMovieResult[];
  totalPages: number;
} {
  if (!isRecord(data)) {
    throw new AdorocinemaShowtimesFetchError('CONTENT_UNRECOGNIZED');
  }

  const payload = data as ShowtimesApiResponse;

  if (
    payload.error === true &&
    payload.message === ADOROCINEMA_SHOWTIMES_NO_SESSIONS_MESSAGE
  ) {
    return { hasSessions: false, results: [], totalPages: 1 };
  }

  const results = validateShowtimesPayload(data);
  const totalPages = Math.max(1, payload.pagination?.totalPages ?? 1);

  return {
    hasSessions: results.length > 0,
    results,
    totalPages,
  };
}

@Injectable()
export class AdorocinemaShowtimesClient {
  constructor(private readonly fetcher: UndiciSafeHtmlFetcherAdapter) {}

  async fetchDay(
    theaterCode: string,
    date: string,
  ): Promise<AdorocinemaDayResult> {
    const aggregated: AdorocinemaMovieResult[] = [];
    let hasSessions = false;
    let totalPages = 1;

    for (let page = 1; page <= totalPages; page += 1) {
      const pageResult = await this.fetchPage(theaterCode, date, page);
      hasSessions = hasSessions || pageResult.hasSessions;
      totalPages = pageResult.totalPages;
      aggregated.push(...pageResult.results);
    }

    return {
      date,
      hasSessions,
      results: aggregated,
    };
  }

  private async fetchPage(
    theaterCode: string,
    date: string,
    page: number,
  ): Promise<{
    hasSessions: boolean;
    results: AdorocinemaMovieResult[];
    totalPages: number;
  }> {
    const url = buildShowtimesUrl(theaterCode, date, page);
    const response = await this.fetcher.fetchJson(url, {
      userAgent: ADOROCINEMA_BROWSER_USER_AGENT,
    });

    if (!response.ok) {
      throw new AdorocinemaShowtimesFetchError(
        'FETCH_FAILED',
        response.reason,
      );
    }

    return parseShowtimesResponse(response.data);
  }
}

export function __testingOnlyParseShowtimesResponse(data: unknown) {
  return parseShowtimesResponse(data);
}

export function __testingOnlyBuildShowtimesUrl(
  theaterCode: string,
  date: string,
  page?: number,
) {
  return buildShowtimesUrl(theaterCode, date, page);
}
