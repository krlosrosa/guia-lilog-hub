import { z } from 'zod';

const nullableOptionalString = z.string().nullable().optional();
const nullableOptionalInt = z.number().int().nullable().optional();
const nullableOptionalPrice = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .nullable();

export const cinemaSessionExtractionSchema = z.object({
  date: z.string(),
  startTime: z.string(),
  room: nullableOptionalString,
  format: nullableOptionalString,
  priceFullCents: nullableOptionalPrice,
  priceHalfCents: nullableOptionalPrice,
});

export const cinemaFilmExtractionSchema = z.object({
  title: z.string(),
  synopsis: nullableOptionalString,
  durationMinutes: nullableOptionalInt,
  ageRating: nullableOptionalString,
  ticketUrl: nullableOptionalString,
  posterUrl: nullableOptionalString,
  sessions: z.array(cinemaSessionExtractionSchema).optional().default([]),
});

export const cinemaExtractionSchema = z.object({
  films: z.array(cinemaFilmExtractionSchema),
});

export type CinemaSessionExtraction = z.infer<typeof cinemaSessionExtractionSchema>;
export type CinemaFilmExtraction = z.infer<typeof cinemaFilmExtractionSchema>;
export type CinemaExtractionOutput = z.infer<typeof cinemaExtractionSchema>;

export type ExtractedSession = {
  date: string;
  startTime: string;
  room: string | null;
  format: string | null;
  priceFullCents: number | null;
  priceHalfCents: number | null;
};

export type ExtractedFilm = {
  title: string;
  synopsis: string | null;
  durationMinutes: number | null;
  ageRating: string | null;
  ticketUrl: string | null;
  posterUrl: string | null;
  sessions: ExtractedSession[];
};

export type ExtractedProgramming = {
  films: ExtractedFilm[];
};

function nullishToNull<T>(value: T | null | undefined): T | null {
  return value ?? null;
}

function normalizePrice(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeSession(session: CinemaSessionExtraction): ExtractedSession {
  return {
    date: session.date,
    startTime: session.startTime,
    room: nullishToNull(session.room),
    format: nullishToNull(session.format),
    priceFullCents: normalizePrice(session.priceFullCents),
    priceHalfCents: normalizePrice(session.priceHalfCents),
  };
}

export function normalizeExtractedProgramming(
  output: CinemaExtractionOutput,
): ExtractedProgramming {
  return {
    films: output.films.map((film) => ({
      title: film.title,
      synopsis: nullishToNull(film.synopsis),
      durationMinutes: nullishToNull(film.durationMinutes),
      ageRating: nullishToNull(film.ageRating),
      ticketUrl: nullishToNull(film.ticketUrl),
      posterUrl: nullishToNull(film.posterUrl),
      sessions: (film.sessions ?? []).map(normalizeSession),
    })),
  };
}
