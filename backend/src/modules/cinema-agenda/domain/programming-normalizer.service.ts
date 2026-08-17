import type {
  CinemaExtractionOutput,
  ExtractedFilm,
  ExtractedProgramming,
  ExtractedSession,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';

const WEEKDAY_OFFSET_FROM_MONDAY: Record<string, number> = {
  segunda: 0,
  'segunda-feira': 0,
  seg: 0,
  terca: 1,
  terça: 1,
  'terca-feira': 1,
  'terça-feira': 1,
  ter: 1,
  quarta: 2,
  'quarta-feira': 2,
  qua: 2,
  quinta: 3,
  'quinta-feira': 3,
  qui: 3,
  sexta: 4,
  'sexta-feira': 4,
  sex: 4,
  sabado: 5,
  sábado: 5,
  sab: 5,
  sáb: 5,
  domingo: 6,
  dom: 6,
};

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

function isWithinWeek(sessionDate: string, weekStart: string): boolean {
  const weekEnd = addDays(weekStart, 6);
  return sessionDate >= weekStart && sessionDate <= weekEnd;
}

function parsePriceToCents(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const normalized = trimmed
    .replace(/^R\$\s*/i, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');

  if (!normalized) {
    return null;
  }

  const amount = Number.parseFloat(normalized);
  if (!Number.isFinite(amount)) {
    return null;
  }

  return Math.round(amount * 100);
}

function normalizeTime(rawTime: string): string | null {
  const trimmed = rawTime.trim();
  if (!trimmed) {
    return null;
  }

  const hhmmMatch = trimmed.match(/^(\d{1,2})[:hH](\d{2})$/);
  if (hhmmMatch) {
    const hours = Number.parseInt(hhmmMatch[1] ?? '0', 10);
    const minutes = Number.parseInt(hhmmMatch[2] ?? '0', 10);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
  }

  const compactMatch = trimmed.match(/^(\d{1,2})h(\d{2})?$/i);
  if (compactMatch) {
    const hours = Number.parseInt(compactMatch[1] ?? '0', 10);
    const minutes = Number.parseInt(compactMatch[2] ?? '0', 10);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
  }

  const isoMatch = trimmed.match(/^(\d{1,2}):(\d{1,2})(?::\d{2})?$/);
  if (isoMatch) {
    const hours = Number.parseInt(isoMatch[1] ?? '0', 10);
    const minutes = Number.parseInt(isoMatch[2] ?? '0', 10);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
  }

  return null;
}

function resolveSessionDate(rawDate: string, weekStart: string): string | null {
  const trimmed = rawDate.trim();
  if (!trimmed) {
    return null;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (brMatch) {
    const day = Number.parseInt(brMatch[1] ?? '0', 10);
    const month = Number.parseInt(brMatch[2] ?? '0', 10);
    const yearPart = brMatch[3];
    const weekYear = Number.parseInt(weekStart.slice(0, 4), 10);
    const year = yearPart
      ? yearPart.length === 2
        ? 2000 + Number.parseInt(yearPart, 10)
        : Number.parseInt(yearPart, 10)
      : weekYear;

    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const weekdayOffset = WEEKDAY_OFFSET_FROM_MONDAY[normalizeToken(trimmed)];
  if (weekdayOffset !== undefined) {
    return addDays(weekStart, weekdayOffset);
  }

  return null;
}

function normalizeOptionalString(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalInt(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  return Math.round(value);
}

export class ProgrammingNormalizerService {
  normalize(
    extraction: CinemaExtractionOutput,
    weekStart: string,
  ): ExtractedProgramming {
    const films = this.dedupeFilmsByTitle(
      extraction.films.map((film) => {
      const sessions: ExtractedSession[] = [];

      for (const session of film.sessions ?? []) {
        const date = resolveSessionDate(session.date, weekStart);
        const startTime = normalizeTime(session.startTime);

        if (!date || !startTime || !isWithinWeek(date, weekStart)) {
          continue;
        }

        sessions.push({
          date,
          startTime,
          room: normalizeOptionalString(session.room),
          format: normalizeOptionalString(session.format),
          priceFullCents: parsePriceToCents(session.priceFullCents),
          priceHalfCents: parsePriceToCents(session.priceHalfCents),
        });
      }

      return {
        title: film.title.trim(),
        synopsis: normalizeOptionalString(film.synopsis),
        durationMinutes: normalizeOptionalInt(film.durationMinutes),
        ageRating: normalizeOptionalString(film.ageRating),
        ticketUrl: normalizeOptionalString(film.ticketUrl),
        posterUrl: normalizeOptionalString(film.posterUrl),
        sessions,
      };
    }),
    );

    return { films };
  }

  private dedupeFilmsByTitle(films: ExtractedFilm[]): ExtractedFilm[] {
    const byTitle = new Map<string, ExtractedFilm>();

    for (const film of films) {
      const key = normalizeToken(film.title);
      if (!key) {
        continue;
      }

      const existing = byTitle.get(key);
      if (!existing) {
        byTitle.set(key, film);
        continue;
      }

      existing.sessions.push(...film.sessions);
      if (!existing.synopsis && film.synopsis) {
        existing.synopsis = film.synopsis;
      }
      if (!existing.durationMinutes && film.durationMinutes) {
        existing.durationMinutes = film.durationMinutes;
      }
      if (!existing.ageRating && film.ageRating) {
        existing.ageRating = film.ageRating;
      }
      if (!existing.ticketUrl && film.ticketUrl) {
        existing.ticketUrl = film.ticketUrl;
      }
      if (!existing.posterUrl && film.posterUrl) {
        existing.posterUrl = film.posterUrl;
      }
    }

    return [...byTitle.values()];
  }
}

export function transformTemplateTime(raw: string): string | null {
  return normalizeTime(raw);
}

export function transformTemplateDate(
  raw: string,
  weekStart: string,
): string | null {
  return resolveSessionDate(raw, weekStart);
}

export function transformTemplatePrice(raw: string): number | null {
  return parsePriceToCents(raw);
}

export function transformTemplateInt(raw: string): number | null {
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) ? parsed : null;
}
