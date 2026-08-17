import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';

export const WEEK_SEARCH_PARAM = 'semana' as const;

export type AgendaStatus = 'DRAFT' | 'FINALIZED' | 'NONE';

export type CollectionRunStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export type ExtractionLayer =
  | 'STRUCTURED_DATA'
  | 'SITE_ADAPTER'
  | 'TEMPLATE'
  | 'LLM';

export type CinemaWeekOverviewItemDto = {
  id: string;
  name: string;
  establishmentId: string | null;
  addressLine: string | null;
  programmingUrl: string | null;
  agendaStatus: AgendaStatus;
  filmsCount: number;
  sessionsCount: number;
  lastCollection: {
    runId: string;
    status: CollectionRunStatus;
    finishedAt: string | null;
    extractionLayer: ExtractionLayer | null;
    templateVersion: number | null;
  } | null;
};

export type CinemaDto = {
  id: string;
  cityId: string;
  establishmentId: string | null;
  name: string;
  addressLine: string | null;
  programmingUrl: string | null;
};

export type CinemaAgendaListPageData = {
  cityId: string;
  cityLabel: string;
  invalidCityFallback: boolean;
  cities: FranchiseeCityDto[];
  weekStart: string;
  cinemas: CinemaWeekOverviewItemDto[];
  quotaUsed: number;
  quotaLimit: number;
};

export type CinemaRegistrationEstablishmentOption = {
  establishmentId: string;
  name: string;
  slug: string;
};

export type CinemaRegistrationPageData = {
  cityId: string;
  cityLabel: string;
  invalidCityFallback: boolean;
  cities: FranchiseeCityDto[];
  establishments: CinemaRegistrationEstablishmentOption[];
};

export type FieldSource = 'AI' | 'HUMAN';

export type CinemaAgendaFilmSessionDto = {
  sessionDate: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
  fieldSources: Record<string, FieldSource>;
};

export type CinemaAgendaFilmDto = {
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterKey: string | null;
  posterSourceUrl: string | null;
  sessions: CinemaAgendaFilmSessionDto[];
  fieldSources: Record<string, FieldSource>;
};

export type WeeklyAgendaDto = {
  id: string;
  cinemaId: string;
  weekStart: string;
  weekEnd: string;
  status: 'DRAFT' | 'FINALIZED';
  films: CinemaAgendaFilmDto[];
};

export type CollectionRunDto = {
  id: string;
  cinemaId: string;
  weekStart: string;
  sourceUrl: string;
  status: CollectionRunStatus;
  failureReason: string | null;
  filmsCount: number | null;
  sessionsCount: number | null;
  extractionLayer: ExtractionLayer | null;
  templateVersion: number | null;
  forceAi: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  proposedTemplate: ProposedTemplateDto | null;
  draft: { films: CinemaAgendaFilmDto[] } | null;
};

export type ProposedTemplateDto = {
  templateId: string;
  version: number;
  selfCheckScore: number;
  filmsCount: number;
  sessionsCount: number;
};

export type SaveAgendaSessionInput = {
  sessionDate: string;
  startTime: string;
  room?: string | null;
  format?: string | null;
  priceFullCents?: number | null;
  priceHalfCents?: number | null;
};

export type SaveAgendaFilmInput = {
  title: string;
  synopsis?: string | null;
  durationMinutes?: number | null;
  ageRating?: string | null;
  ticketUrl?: string | null;
  posterKey?: string | null;
  posterSourceUrl?: string | null;
  sessions: SaveAgendaSessionInput[];
};

export type SaveWeeklyAgendaInput = {
  cityId: string;
  cinemaId: string;
  weekStart: string;
  films: SaveAgendaFilmInput[];
  collectionRunId?: string;
  replaceConfirmed?: boolean;
};

export type SetAgendaStatusInput = {
  cityId: string;
  cinemaId: string;
  agendaId: string;
  status: 'DRAFT' | 'FINALIZED';
};

export type StartCollectionInput = {
  cityId: string;
  cinemaId: string;
  weekStart: string;
  sourceUrl?: string;
  forceAi?: boolean;
};

export const RUN_SEARCH_PARAM = 'runId' as const;
export const REPLACE_SEARCH_PARAM = 'substituir' as const;

export type CinemaCollectionPageData = {
  cityId: string;
  cityLabel: string;
  invalidCityFallback: boolean;
  cities: FranchiseeCityDto[];
  weekStart: string;
  cinemaId: string;
  cinemaName: string;
  savedProgrammingUrl: string | null;
  quotaUsed: number;
  quotaLimit: number;
  existingAgenda: WeeklyAgendaDto | null;
  hasHumanEdits: boolean;
  humanEditCount: number;
  existingSessionsCount: number;
};

export type CinemaAgendaFilmWithPosterDto = CinemaAgendaFilmDto & {
  posterPublicUrl: string | null;
};

export type CinemaReviewPageData = {
  cityId: string;
  cityLabel: string;
  invalidCityFallback: boolean;
  cities: FranchiseeCityDto[];
  weekStart: string;
  cinemaId: string;
  cinemaName: string;
  agenda: WeeklyAgendaDto | null;
  initialFilms: CinemaAgendaFilmWithPosterDto[];
  collectionRunId: string | null;
  replaceConfirmed: boolean;
  sourceUrl: string | null;
  extractionLayer: ExtractionLayer | null;
  templateVersion: number | null;
  forceAi: boolean;
  showDegradationWarning: boolean;
  previousWeekFilmsCount: number | null;
  quotaUsed: number;
  quotaLimit: number;
  collectionSummary: {
    filmsCount: number;
    sessionsCount: number;
    finishedAt: string | null;
  } | null;
  proposedTemplate: ProposedTemplateDto | null;
};
