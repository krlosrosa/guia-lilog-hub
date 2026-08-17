export type PublicCinemaWeekQuery = {
  cityId: string;
  weekStart: string;
};

export type PublicSessionRow = {
  sessionDate: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
};

export type PublicFilmRow = {
  id: string;
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterKey: string | null;
  sortOrder: number;
  sessions: PublicSessionRow[];
};

export type PublicCinemaWithAgenda = {
  id: string;
  name: string;
  addressLine: string | null;
  establishmentSlug: string | null;
  films: PublicFilmRow[];
};

export abstract class PublicCinemaReadRepository {
  abstract findFinalizedWeek(
    query: PublicCinemaWeekQuery,
  ): Promise<PublicCinemaWithAgenda[]>;

  abstract listNavigableWeeks(
    cityId: string,
    fromWeekStart: string,
  ): Promise<string[]>;
}
