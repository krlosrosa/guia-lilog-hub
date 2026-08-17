import { env } from '~/env';

import type {
  CinemaAgendaFilmDto,
  CinemaAgendaFilmSessionDto,
  ExtractionLayer,
  FieldSource,
  WeeklyAgendaDto,
} from './cinema-agenda.types';

const POSTER_PATH_PREFIX = '/api/v1/media/';

export function resolveCinemaPosterPublicUrl(
  posterKey: string | null | undefined,
): string | null {
  if (!posterKey?.trim()) {
    return null;
  }

  const encoded = posterKey
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `${env.BACKEND_ORIGIN.replace(/\/$/, '')}${POSTER_PATH_PREFIX}${encoded}`;
}

export function agendaHasHumanEdits(agenda: WeeklyAgendaDto | null): boolean {
  if (!agenda) {
    return false;
  }

  for (const film of agenda.films) {
    if (Object.values(film.fieldSources).includes('HUMAN')) {
      return true;
    }

    for (const session of film.sessions) {
      if (Object.values(session.fieldSources).includes('HUMAN')) {
        return true;
      }
    }
  }

  return false;
}

export function countHumanEdits(agenda: WeeklyAgendaDto | null): number {
  if (!agenda) {
    return 0;
  }

  let count = 0;

  for (const film of agenda.films) {
    count += Object.values(film.fieldSources).filter(
      (source) => source === 'HUMAN',
    ).length;

    for (const session of film.sessions) {
      count += Object.values(session.fieldSources).filter(
        (source) => source === 'HUMAN',
      ).length;
    }
  }

  return count;
}

type DraftSessionPayload = {
  date?: string;
  sessionDate?: string;
  startTime: string;
  room?: string | null;
  format?: string | null;
  priceFullCents?: number | null;
  priceHalfCents?: number | null;
  fieldSources?: Record<string, FieldSource>;
};

type DraftFilmPayload = {
  title: string;
  synopsis?: string | null;
  durationMinutes?: number | null;
  ageRating?: string | null;
  ticketUrl?: string | null;
  posterKey?: string | null;
  posterUrl?: string | null;
  posterSourceUrl?: string | null;
  fieldSources?: Record<string, FieldSource>;
  sessions: DraftSessionPayload[];
};

function normalizeDraftSession(
  session: DraftSessionPayload,
): CinemaAgendaFilmSessionDto {
  return {
    sessionDate: session.sessionDate ?? session.date ?? '',
    startTime: session.startTime,
    room: session.room ?? null,
    format: session.format ?? null,
    priceFullCents: session.priceFullCents ?? null,
    priceHalfCents: session.priceHalfCents ?? null,
    fieldSources: session.fieldSources ?? {},
  };
}

export function normalizeDraftFilms(
  films: DraftFilmPayload[],
): CinemaAgendaFilmDto[] {
  return films.map((film) => ({
    title: film.title,
    synopsis: film.synopsis ?? null,
    durationMinutes: film.durationMinutes ?? null,
    ageRating: film.ageRating ?? null,
    ticketUrl: film.ticketUrl ?? null,
    posterKey: film.posterKey ?? null,
    posterSourceUrl: film.posterSourceUrl ?? film.posterUrl ?? null,
    fieldSources: film.fieldSources ?? {},
    sessions: film.sessions.map(normalizeDraftSession),
  }));
}

export function isFieldEmpty(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === 'string') {
    return value.trim().length === 0;
  }

  return false;
}

export function resolveSourceBadgeState(
  fieldKey: string,
  value: unknown,
  fieldSources: Record<string, FieldSource>,
  editedLocally: boolean,
): 'ai' | 'human' | 'missing' {
  if (editedLocally || fieldSources[fieldKey] === 'HUMAN') {
    return 'human';
  }

  if (!isFieldEmpty(value)) {
    return 'ai';
  }

  return 'missing';
}

export function formatPriceFromCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) {
    return '';
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

export function parsePriceToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed
    .replace(/[^\d,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');

  const parsed = Number.parseFloat(normalized);
  if (Number.isNaN(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100);
}

function normalizeHttpUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    return parsed.href;
  } catch {
    return null;
  }
}

export function isSafeHttpUrl(value: string | null | undefined): value is string {
  return normalizeHttpUrl(value ?? '') !== null;
}

export function normalizeHttpUrlForSave(
  value: string | null | undefined,
): string | null {
  if (!value?.trim()) {
    return null;
  }

  return normalizeHttpUrl(value);
}

export function formatSessionDayLabel(sessionDate: string): string {
  if (!sessionDate) {
    return '—';
  }

  const date = new Date(`${sessionDate}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return sessionDate;
  }

  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
    .format(date)
    .replace(/\./g, '');
  const day = date.getUTCDate();

  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}`;
}

/** Matches backend default `CINEMA_TEMPLATE_DEGRADATION_RATIO`. */
export const TEMPLATE_DEGRADATION_RATIO = 0.6;

export function shouldShowTemplateDegradationWarning(
  extractionLayer: ExtractionLayer | null,
  currentFilmsCount: number,
  previousWeekFilmsCount: number | null,
  ratio = TEMPLATE_DEGRADATION_RATIO,
): boolean {
  if (extractionLayer !== 'TEMPLATE') {
    return false;
  }

  if (!previousWeekFilmsCount || previousWeekFilmsCount <= 0) {
    return false;
  }

  return currentFilmsCount / previousWeekFilmsCount < ratio;
}
