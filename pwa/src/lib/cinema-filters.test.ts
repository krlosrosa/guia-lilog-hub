import { describe, expect, it } from 'vitest';

import {
  applyCinemaFilters,
  DEFAULT_CINEMA_FILTERS,
  deriveFilterFacets,
  flattenSnapshotFilms,
  hasActiveFilters,
} from '~/lib/cinema-filters';
import type { PublicCinemaWeekSnapshot } from '~/lib/cinema';

const snapshot: PublicCinemaWeekSnapshot = {
  city: { slug: 'bauru', name: 'Bauru' },
  weekStart: '2026-08-10',
  weekEnd: '2026-08-16',
  navigableWeeks: ['2026-08-10'],
  cinemas: [
    {
      id: 'cinema-1',
      name: 'Cinemark',
      addressLine: null,
      establishmentSlug: 'cinemark',
      films: [
        {
          id: 'film-1',
          title: 'Filme A',
          synopsis: null,
          durationMinutes: 120,
          ageRating: '12',
          ticketUrl: null,
          posterUrl: null,
          sessions: [
            {
              sessionDate: '2026-08-10',
              startTime: '19:00:00',
              room: null,
              format: '2D Dublado',
              priceFullCents: 3000,
              priceHalfCents: null,
            },
          ],
        },
      ],
    },
    {
      id: 'cinema-2',
      name: 'Cine Araújo',
      addressLine: null,
      establishmentSlug: null,
      films: [
        {
          id: 'film-2',
          title: 'Filme B',
          synopsis: null,
          durationMinutes: null,
          ageRating: 'L',
          ticketUrl: null,
          posterUrl: null,
          sessions: [
            {
              sessionDate: '2026-08-11',
              startTime: '15:00:00',
              room: null,
              format: '3D Legendado',
              priceFullCents: null,
              priceHalfCents: null,
            },
          ],
        },
      ],
    },
  ],
};

describe('cinema-filters', () => {
  it('derives facets ignoring missing optional fields', () => {
    const facets = deriveFilterFacets(snapshot);

    expect(facets.cinemas).toHaveLength(2);
    expect(facets.formats).toEqual(['2D Dublado', '3D Legendado']);
    expect(facets.ageRatings).toEqual(['12', 'L']);
    expect(facets.hasPriceData).toBe(true);
  });

  it('filters by day and search together', () => {
    const films = flattenSnapshotFilms(snapshot);
    const filtered = applyCinemaFilters(films, {
      ...DEFAULT_CINEMA_FILTERS,
      day: '2026-08-10',
      search: 'filme a',
    });

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.filmId).toBe('film-1');
  });

  it('returns empty list when combination has no match', () => {
    const films = flattenSnapshotFilms(snapshot);
    const filtered = applyCinemaFilters(films, {
      ...DEFAULT_CINEMA_FILTERS,
      cinemaId: 'cinema-1',
      format: '3D Legendado',
    });

    expect(filtered).toHaveLength(0);
  });

  it('detects active filters', () => {
    expect(hasActiveFilters(DEFAULT_CINEMA_FILTERS)).toBe(false);
    expect(
      hasActiveFilters({ ...DEFAULT_CINEMA_FILTERS, search: 'abc' }),
    ).toBe(true);
  });
});
