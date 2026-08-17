import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import type {
  CinemaExtractionOutput,
  CinemaFilmExtraction,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  readScriptPayloads,
  parseJsonPayload,
  type HtmlDocument,
} from '~/modules/cinema-agenda/infra/extraction/html-document.util';
import { StructuredDataReader } from '~/modules/cinema-agenda/infra/extraction/readers/structured-data.reader';
import {
  asRecord,
  parseAmountToCents,
  splitDateTime,
  textOrNull,
} from '~/modules/cinema-agenda/infra/extraction/readers/structured-value.util';

const JSON_LD_SELECTOR = 'script[type="application/ld+json"]';

const SCREENING_EVENT_TYPE = 'screeningevent';
const MOVIE_TYPE = 'movie';
const MOVIE_THEATER_TYPE = 'movietheater';

const MAX_GRAPH_DEPTH = 8;
const ISO_DURATION_PATTERN = /^PT(?:(\d+)H)?(?:(\d+)M)?$/i;
const HALF_TICKET_PATTERN = /meia/i;
const FULL_TICKET_PATTERN = /inteira|integral|full/i;

// The extraction contract has no currency field, so cents may only be filled
// when the page declares the currency the rest of the module assumes.
const ACCEPTED_CURRENCY = 'BRL';

const nullableText = z.unknown().optional();

const offerSchema = z.object({
  name: nullableText,
  category: nullableText,
  price: nullableText,
  priceCurrency: nullableText,
  url: nullableText,
});

const screeningEventSchema = z.object({
  startDate: z.string(),
  name: nullableText,
  location: z.unknown().optional(),
  offers: z.unknown().optional(),
  videoFormat: nullableText,
  workPresented: z.unknown().optional(),
});

const movieSchema = z.object({
  name: nullableText,
  description: nullableText,
  duration: nullableText,
  contentRating: nullableText,
  image: z.unknown().optional(),
});

type ParsedOffer = {
  label: string | null;
  priceCents: number | null;
  url: string | null;
};

type OfferPrices = {
  full: number | null;
  half: number | null;
};

function typeTokens(node: Record<string, unknown>): string[] {
  const raw = node['@type'];

  if (typeof raw === 'string') {
    return [raw.toLowerCase()];
  }

  if (Array.isArray(raw)) {
    return raw
      .filter((token): token is string => typeof token === 'string')
      .map((token) => token.toLowerCase());
  }

  return [];
}

function matchesType(node: Record<string, unknown>, type: string): boolean {
  return typeTokens(node).some((token) => token.endsWith(type));
}

function flattenNodes(
  value: unknown,
  depth: number,
  collected: Record<string, unknown>[],
): void {
  if (depth > MAX_GRAPH_DEPTH) {
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      flattenNodes(item, depth + 1, collected);
    }
    return;
  }

  const record = asRecord(value);
  if (!record) {
    return;
  }

  collected.push(record);
  flattenNodes(record['@graph'], depth + 1, collected);
}

function parseIsoDurationMinutes(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value);
  }

  const text = textOrNull(value);
  if (!text) {
    return null;
  }

  const match = ISO_DURATION_PATTERN.exec(text);
  if (!match) {
    return null;
  }

  const hours = Number.parseInt(match[1] ?? '0', 10);
  const minutes = Number.parseInt(match[2] ?? '0', 10);
  const total = hours * 60 + minutes;

  return total > 0 ? total : null;
}

function firstImageUrl(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = firstImageUrl(item);
      if (url) {
        return url;
      }
    }
    return null;
  }

  const record = asRecord(value);
  if (record) {
    return textOrNull(record.url) ?? textOrNull(record.contentUrl);
  }

  return textOrNull(value);
}

function roomFromLocation(value: unknown): string | null {
  const location = asRecord(value);
  if (!location) {
    return textOrNull(value);
  }

  // A theater is the venue, not the auditorium — filling `room` with it would
  // put the cinema name where the screen number belongs.
  if (matchesType(location, MOVIE_THEATER_TYPE)) {
    return null;
  }

  return textOrNull(location.name);
}

function parseOffers(value: unknown): ParsedOffer[] {
  const candidates = Array.isArray(value) ? value : [value];
  const offers: ParsedOffer[] = [];

  for (const candidate of candidates) {
    const parsed = offerSchema.safeParse(candidate);
    if (!parsed.success) {
      continue;
    }

    const currency = textOrNull(parsed.data.priceCurrency);
    const priceAllowed =
      currency === null || currency.toUpperCase() === ACCEPTED_CURRENCY;

    offers.push({
      label: textOrNull(parsed.data.name) ?? textOrNull(parsed.data.category),
      priceCents: priceAllowed ? parseAmountToCents(parsed.data.price) : null,
      url: textOrNull(parsed.data.url),
    });
  }

  return offers;
}

function findLabelledPrice(
  offers: ParsedOffer[],
  pattern: RegExp,
): number | null {
  return (
    offers.find((offer) => offer.label !== null && pattern.test(offer.label))
      ?.priceCents ?? null
  );
}

function resolveOfferPrices(offers: ParsedOffer[]): OfferPrices {
  const priced = offers.filter((offer) => offer.priceCents !== null);
  const half = findLabelledPrice(priced, HALF_TICKET_PATTERN);
  const labelledFull = findLabelledPrice(priced, FULL_TICKET_PATTERN);

  if (labelledFull !== null) {
    return { full: labelledFull, half };
  }

  if (half !== null) {
    return { full: null, half };
  }

  return { full: priced[0]?.priceCents ?? null, half: null };
}

function ticketUrlFromOffers(offers: ParsedOffer[]): string | null {
  return offers.find((offer) => offer.url !== null)?.url ?? null;
}

function emptyFilm(title: string): CinemaFilmExtraction {
  return {
    title,
    synopsis: null,
    durationMinutes: null,
    ageRating: null,
    ticketUrl: null,
    posterUrl: null,
    sessions: [],
  };
}

@Injectable()
export class JsonLdReader extends StructuredDataReader {
  readonly name = 'json-ld';

  read(document: HtmlDocument): CinemaExtractionOutput | null {
    const nodes = this.collectNodes(document);
    if (nodes.length === 0) {
      return null;
    }

    const films = new Map<string, CinemaFilmExtraction>();

    for (const node of nodes) {
      if (matchesType(node, SCREENING_EVENT_TYPE)) {
        this.applyScreeningEvent(node, films);
        continue;
      }

      if (matchesType(node, MOVIE_TYPE)) {
        this.applyMovie(node, films);
      }
    }

    const withSessions = [...films.values()].filter(
      (film) => film.sessions.length > 0,
    );

    return withSessions.length > 0 ? { films: withSessions } : null;
  }

  private collectNodes(document: HtmlDocument): Record<string, unknown>[] {
    const collected: Record<string, unknown>[] = [];

    for (const payload of readScriptPayloads(document, JSON_LD_SELECTOR)) {
      flattenNodes(parseJsonPayload(payload), 0, collected);
    }

    return collected;
  }

  private applyScreeningEvent(
    node: Record<string, unknown>,
    films: Map<string, CinemaFilmExtraction>,
  ): void {
    const parsed = screeningEventSchema.safeParse(node);
    if (!parsed.success) {
      return;
    }

    const event = parsed.data;
    const moment = splitDateTime(event.startDate);
    if (!moment) {
      return;
    }

    const work = asRecord(event.workPresented);
    const title =
      textOrNull(work?.name) ??
      textOrNull(event.workPresented) ??
      textOrNull(event.name);

    if (!title) {
      return;
    }

    const film = this.ensureFilm(films, title);
    if (work) {
      this.mergeMovie(film, work);
    }

    const offers = parseOffers(event.offers);
    const prices = resolveOfferPrices(offers);
    film.ticketUrl ??= ticketUrlFromOffers(offers);

    film.sessions.push({
      date: moment.date,
      startTime: moment.startTime,
      room: roomFromLocation(event.location),
      format: textOrNull(event.videoFormat),
      priceFullCents: prices.full,
      priceHalfCents: prices.half,
    });
  }

  private applyMovie(
    node: Record<string, unknown>,
    films: Map<string, CinemaFilmExtraction>,
  ): void {
    const title = textOrNull(node.name);
    if (!title) {
      return;
    }

    this.mergeMovie(this.ensureFilm(films, title), node);
  }

  private mergeMovie(
    film: CinemaFilmExtraction,
    node: Record<string, unknown>,
  ): void {
    const parsed = movieSchema.safeParse(node);
    if (!parsed.success) {
      return;
    }

    const movie = parsed.data;
    film.synopsis ??= textOrNull(movie.description);
    film.durationMinutes ??= parseIsoDurationMinutes(movie.duration);
    film.ageRating ??= textOrNull(movie.contentRating);
    film.posterUrl ??= firstImageUrl(movie.image);
  }

  private ensureFilm(
    films: Map<string, CinemaFilmExtraction>,
    title: string,
  ): CinemaFilmExtraction {
    const key = title.trim().toLowerCase();
    const existing = films.get(key);
    if (existing) {
      return existing;
    }

    const film = emptyFilm(title.trim());
    films.set(key, film);

    return film;
  }
}
