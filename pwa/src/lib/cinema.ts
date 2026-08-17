import 'server-only';

import {
  ApiNotFoundError,
  BackendFetchError,
  apiClient,
} from '~/lib/api-client';

export interface PublicSessionDto {
  sessionDate: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
}

export interface PublicFilmDto {
  id: string;
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterUrl: string | null;
  sessions: PublicSessionDto[];
}

export interface PublicCinemaDto {
  id: string;
  name: string;
  addressLine: string | null;
  establishmentSlug: string | null;
  films: PublicFilmDto[];
}

export interface PublicCinemaWeekSnapshot {
  city: { slug: string; name: string };
  weekStart: string;
  weekEnd: string;
  navigableWeeks: string[];
  cinemas: PublicCinemaDto[];
}

export async function getPublicCinemaWeek(input: {
  citySlug: string;
  weekStart?: string;
}): Promise<PublicCinemaWeekSnapshot | null> {
  const params = new URLSearchParams();
  if (input.weekStart) {
    params.set('weekStart', input.weekStart);
  }

  const query = params.toString();
  const path = `/v1/cities/${encodeURIComponent(input.citySlug)}/cinema${
    query ? `?${query}` : ''
  }`;

  try {
    return await apiClient.get<PublicCinemaWeekSnapshot>(path);
  } catch (error) {
    if (error instanceof ApiNotFoundError) {
      return null;
    }

    throw error;
  }
}

export { BackendFetchError };
