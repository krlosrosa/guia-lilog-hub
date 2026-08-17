import type {
  PublicCinemaWeekSnapshot,
  PublicFilmDto,
  PublicSessionDto,
} from '~/lib/cinema';

export type CinemaLayout = 'grid' | 'list';

export type PriceRangeFilter = 'any' | 'under20' | '20to35' | 'over35';

export type CinemaFilters = {
  day: string | null;
  cinemaId: string | null;
  format: string | null;
  ageRating: string | null;
  priceRange: PriceRangeFilter;
  search: string;
};

export const DEFAULT_CINEMA_FILTERS: CinemaFilters = {
  day: null,
  cinemaId: null,
  format: null,
  ageRating: null,
  priceRange: 'any',
  search: '',
};

export type CinemaFilmView = {
  filmId: string;
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterUrl: string | null;
  cinemaId: string;
  cinemaName: string;
  establishmentSlug: string | null;
  cinemaAddressLine: string | null;
  formats: string[];
  sessionTimes: string[];
  sessions: PublicSessionDto[];
};

export type CinemaFilterFacets = {
  cinemas: Array<{ id: string; name: string }>;
  formats: string[];
  ageRatings: string[];
  hasPriceData: boolean;
};

function normalizeTime(startTime: string): string {
  return startTime.slice(0, 5);
}

function sessionPriceCents(session: PublicSessionDto): number | null {
  return session.priceFullCents ?? session.priceHalfCents;
}

function matchesPriceRange(
  session: PublicSessionDto,
  priceRange: PriceRangeFilter,
): boolean {
  if (priceRange === 'any') {
    return true;
  }

  const cents = sessionPriceCents(session);
  if (cents == null) {
    return false;
  }

  if (priceRange === 'under20') {
    return cents < 2000;
  }

  if (priceRange === '20to35') {
    return cents >= 2000 && cents <= 3500;
  }

  return cents > 3500;
}

function matchesDay(session: PublicSessionDto, day: string | null): boolean {
  if (!day) {
    return true;
  }

  return session.sessionDate === day;
}

function matchesSearch(title: string, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (!normalized) {
    return true;
  }

  return title.toLowerCase().includes(normalized);
}

export function flattenSnapshotFilms(
  snapshot: PublicCinemaWeekSnapshot,
): CinemaFilmView[] {
  const views: CinemaFilmView[] = [];

  for (const cinema of snapshot.cinemas) {
    for (const film of cinema.films) {
      views.push(toFilmView(film, cinema));
    }
  }

  return views.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

function toFilmView(
  film: PublicFilmDto,
  cinema: PublicCinemaWeekSnapshot['cinemas'][number],
): CinemaFilmView {
  const formats = [
    ...new Set(
      film.sessions
        .map((session) => session.format)
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort();

  const sessionTimes = [
    ...new Set(film.sessions.map((session) => normalizeTime(session.startTime))),
  ].sort();

  return {
    filmId: film.id,
    title: film.title,
    synopsis: film.synopsis,
    durationMinutes: film.durationMinutes,
    ageRating: film.ageRating,
    ticketUrl: film.ticketUrl,
    posterUrl: film.posterUrl,
    cinemaId: cinema.id,
    cinemaName: cinema.name,
    establishmentSlug: cinema.establishmentSlug,
    cinemaAddressLine: cinema.addressLine,
    formats,
    sessionTimes,
    sessions: film.sessions,
  };
}

export function deriveFilterFacets(
  snapshot: PublicCinemaWeekSnapshot,
): CinemaFilterFacets {
  const cinemas = snapshot.cinemas.map((cinema) => ({
    id: cinema.id,
    name: cinema.name,
  }));

  const formats = new Set<string>();
  const ageRatings = new Set<string>();
  let hasPriceData = false;

  for (const cinema of snapshot.cinemas) {
    for (const film of cinema.films) {
      if (film.ageRating) {
        ageRatings.add(film.ageRating);
      }

      for (const session of film.sessions) {
        if (session.format) {
          formats.add(session.format);
        }

        if (session.priceFullCents != null || session.priceHalfCents != null) {
          hasPriceData = true;
        }
      }
    }
  }

  return {
    cinemas,
    formats: [...formats].sort(),
    ageRatings: [...ageRatings].sort(),
    hasPriceData,
  };
}

export function applyCinemaFilters(
  films: CinemaFilmView[],
  filters: CinemaFilters,
): CinemaFilmView[] {
  return films
    .filter((film) => {
      if (filters.cinemaId && film.cinemaId !== filters.cinemaId) {
        return false;
      }

      if (filters.ageRating && film.ageRating !== filters.ageRating) {
        return false;
      }

      if (!matchesSearch(film.title, filters.search)) {
        return false;
      }

      const matchingSessions = film.sessions.filter((session) => {
        if (!matchesDay(session, filters.day)) {
          return false;
        }

        if (filters.format && session.format !== filters.format) {
          return false;
        }

        if (!matchesPriceRange(session, filters.priceRange)) {
          return false;
        }

        return true;
      });

      return matchingSessions.length > 0;
    })
    .map((film) => {
      const sessions = film.sessions.filter((session) => {
        if (!matchesDay(session, filters.day)) {
          return false;
        }

        if (filters.format && session.format !== filters.format) {
          return false;
        }

        if (!matchesPriceRange(session, filters.priceRange)) {
          return false;
        }

        return true;
      });

      const formats = [
        ...new Set(
          sessions
            .map((session) => session.format)
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort();

      const sessionTimes = [
        ...new Set(sessions.map((session) => normalizeTime(session.startTime))),
      ].sort();

      return {
        ...film,
        sessions,
        formats,
        sessionTimes,
      };
    });
}

export function hasActiveFilters(filters: CinemaFilters): boolean {
  return (
    filters.day !== null ||
    filters.cinemaId !== null ||
    filters.format !== null ||
    filters.ageRating !== null ||
    filters.priceRange !== 'any' ||
    filters.search.trim().length > 0
  );
}

export function buildCinemaFilmHref(filmId: string, weekStart: string): string {
  return `/cinema/${filmId}?weekStart=${encodeURIComponent(weekStart)}`;
}

export function findFilmInSnapshot(
  snapshot: PublicCinemaWeekSnapshot,
  filmId: string,
): CinemaFilmView | null {
  for (const cinema of snapshot.cinemas) {
    const film = cinema.films.find((item) => item.id === filmId);
    if (film) {
      return toFilmView(film, cinema);
    }
  }

  return null;
}

export function formatWeekRangeLabel(weekStart: string, weekEnd: string): string {
  const start = new Date(`${weekStart}T12:00:00.000Z`);
  const end = new Date(`${weekEnd}T12:00:00.000Z`);
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  return `${formatter.format(start)} – ${formatter.format(end)}`;
}

export function todayIsoInWeek(weekStart: string, weekEnd: string): string | null {
  const today = new Date().toISOString().slice(0, 10);
  if (today >= weekStart && today <= weekEnd) {
    return today;
  }

  return null;
}

export function weekDayOptions(
  weekStart: string,
  weekEnd: string,
): Array<{ isoDate: string; label: string }> {
  const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const options: Array<{ isoDate: string; label: string }> = [];
  let cursor = weekStart;

  for (let index = 0; index < 7; index += 1) {
    options.push({ isoDate: cursor, label: labels[index] ?? cursor });
    if (cursor >= weekEnd) {
      break;
    }
    const next = new Date(`${cursor}T12:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    cursor = next.toISOString().slice(0, 10);
  }

  return options;
}

export function formatPrice(cents: number | null): string | null {
  if (cents == null) {
    return null;
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

export function formatDuration(minutes: number | null): string | null {
  if (minutes == null) {
    return null;
  }

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) {
    return `${remainder}min`;
  }

  return remainder === 0 ? `${hours}h` : `${hours}h${remainder}min`;
}
