import type {
  FieldSource,
  FieldSourcesMap,
} from '~/modules/cinema-agenda/domain/field-source';

export type { FieldSource, FieldSourcesMap };

export type AgendaSessionRecord = {
  id: string;
  filmId: string;
  sessionDate: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
  fieldSources: FieldSourcesMap;
};

export type AgendaFilmRecord = {
  id: string;
  agendaId: string;
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterKey: string | null;
  posterSourceUrl: string | null;
  sortOrder: number;
  fieldSources: FieldSourcesMap;
  sessions: AgendaSessionRecord[];
};

export type WeeklyAgendaStatus = 'DRAFT' | 'FINALIZED';

export type WeeklyAgendaRecord = {
  id: string;
  cinemaId: string;
  weekStart: string;
  weekEnd: string;
  status: WeeklyAgendaStatus;
  films: AgendaFilmRecord[];
};

export type ReplaceWeekSessionInput = {
  sessionDate: string;
  startTime: string;
  room?: string | null;
  format?: string | null;
  priceFullCents?: number | null;
  priceHalfCents?: number | null;
  fieldSources: FieldSourcesMap;
};

export type ReplaceWeekFilmInput = {
  title: string;
  synopsis?: string | null;
  durationMinutes?: number | null;
  ageRating?: string | null;
  ticketUrl?: string | null;
  posterKey?: string | null;
  posterSourceUrl?: string | null;
  sortOrder: number;
  fieldSources: FieldSourcesMap;
  sessions: ReplaceWeekSessionInput[];
};

export abstract class WeeklyAgendaRepository {
  abstract findById(
    agendaId: string,
    cinemaId: string,
    cityId: string,
  ): Promise<WeeklyAgendaRecord | null>;

  abstract findByCinemaAndWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord | null>;

  abstract createForWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord>;

  abstract replaceWeekContent(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    films: ReplaceWeekFilmInput[],
  ): Promise<WeeklyAgendaRecord>;

  abstract updateStatus(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    status: WeeklyAgendaStatus,
  ): Promise<WeeklyAgendaRecord | null>;
}
