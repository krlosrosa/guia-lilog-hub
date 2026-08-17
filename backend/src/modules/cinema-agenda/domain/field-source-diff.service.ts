import type { ExtractedFilm } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import type { FieldSourcesMap } from '~/modules/cinema-agenda/domain/field-source';
import type { WeeklyAgendaRecord } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';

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

export type SaveAgendaSessionInput = {
  sessionDate: string;
  startTime: string;
  room?: string | null;
  format?: string | null;
  priceFullCents?: number | null;
  priceHalfCents?: number | null;
};

const FILM_FIELD_KEYS = [
  'title',
  'synopsis',
  'durationMinutes',
  'ageRating',
  'ticketUrl',
  'posterKey',
  'posterSourceUrl',
] as const;

const SESSION_FIELD_KEYS = [
  'sessionDate',
  'startTime',
  'room',
  'format',
  'priceFullCents',
  'priceHalfCents',
] as const;


function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === 'string') {
    return value.trim().length === 0;
  }

  return false;
}

function normalizeComparableValue(value: unknown): string | number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    return value.trim();
  }

  return String(value).trim();
}

function valuesAreEqual(left: unknown, right: unknown): boolean {
  return normalizeComparableValue(left) === normalizeComparableValue(right);
}


function buildFieldSourcesFromValues(
  values: Record<string, unknown>,
  draftValues: Record<string, unknown> | undefined,
  fieldKeys: readonly string[],
  manualOnly: boolean,
): FieldSourcesMap {
  const fieldSources: FieldSourcesMap = {};

  for (const field of fieldKeys) {
    const value = values[field];

    if (isEmptyValue(value)) {
      continue;
    }

    if (manualOnly) {
      fieldSources[field] = 'HUMAN';
      continue;
    }

    const draftValue = draftValues?.[field];
    fieldSources[field] =
      valuesAreEqual(value, draftValue) && !isEmptyValue(draftValue)
        ? 'AI'
        : 'HUMAN';
  }

  return fieldSources;
}

export function diffFilmFieldSources(
  film: SaveAgendaFilmInput,
  draftFilm: ExtractedFilm | undefined,
  manualOnly: boolean,
): FieldSourcesMap {
  const values: Record<string, unknown> = {
    title: film.title,
    synopsis: film.synopsis,
    durationMinutes: film.durationMinutes,
    ageRating: film.ageRating,
    ticketUrl: film.ticketUrl,
    posterKey: film.posterKey,
    posterSourceUrl: film.posterSourceUrl,
  };

  const draftValues = draftFilm
    ? {
        title: draftFilm.title,
        synopsis: draftFilm.synopsis,
        durationMinutes: draftFilm.durationMinutes,
        ageRating: draftFilm.ageRating,
        ticketUrl: draftFilm.ticketUrl,
        posterKey: null,
        posterSourceUrl: draftFilm.posterUrl,
      }
    : undefined;

  return buildFieldSourcesFromValues(
    values,
    draftValues,
    FILM_FIELD_KEYS,
    manualOnly,
  );
}

export function diffSessionFieldSources(
  session: SaveAgendaSessionInput,
  draftSession: ExtractedFilm['sessions'][number] | undefined,
  manualOnly: boolean,
): FieldSourcesMap {
  const values: Record<string, unknown> = {
    sessionDate: session.sessionDate,
    startTime: session.startTime,
    room: session.room,
    format: session.format,
    priceFullCents: session.priceFullCents,
    priceHalfCents: session.priceHalfCents,
  };

  const draftValues = draftSession
    ? {
        sessionDate: draftSession.date,
        startTime: draftSession.startTime,
        room: draftSession.room,
        format: draftSession.format,
        priceFullCents: draftSession.priceFullCents,
        priceHalfCents: draftSession.priceHalfCents,
      }
    : undefined;

  return buildFieldSourcesFromValues(
    values,
    draftValues,
    SESSION_FIELD_KEYS,
    manualOnly,
  );
}

export function agendaHasHumanEdits(agenda: WeeklyAgendaRecord): boolean {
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

export function mapDraftFilms(payload: unknown): ExtractedFilm[] {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('films' in payload) ||
    !Array.isArray((payload as { films: unknown }).films)
  ) {
    return [];
  }

  return (payload as { films: ExtractedFilm[] }).films;
}
