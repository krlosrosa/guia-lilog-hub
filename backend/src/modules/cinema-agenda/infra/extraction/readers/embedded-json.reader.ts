import { Injectable } from '@nestjs/common';

import type {
  CinemaExtractionOutput,
  CinemaFilmExtraction,
  CinemaSessionExtraction,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  readScriptPayloads,
  parseJsonPayload,
  type HtmlDocument,
} from '~/modules/cinema-agenda/infra/extraction/html-document.util';
import { StructuredDataReader } from '~/modules/cinema-agenda/infra/extraction/readers/structured-data.reader';
import {
  isRecord,
  parseAmountToCents,
  pickString,
  splitDateTime,
  type ExtractedMoment,
} from '~/modules/cinema-agenda/infra/extraction/readers/structured-value.util';

const EMBEDDED_JSON_SELECTOR =
  'script#__NEXT_DATA__, script[type="application/json"]';

const MAX_WALK_DEPTH = 12;
const MAX_CANDIDATES = 2_000;

const TITLE_KEYS = [
  'title',
  'titulo',
  'título',
  'name',
  'nome',
  'moviename',
  'movietitle',
  'filmtitle',
  'filme',
  'film',
];

const DATE_KEYS = [
  'date',
  'data',
  'day',
  'dia',
  'sessiondate',
  'showdate',
  'startdate',
  'datahora',
  'datetime',
];

const TIME_KEYS = [
  'time',
  'hora',
  'horario',
  'horário',
  'starttime',
  'showtime',
  'sessiontime',
  'hour',
];

const ROOM_KEYS = ['room', 'sala', 'auditorium', 'screen'];

const FORMAT_KEYS = [
  'format',
  'formato',
  'videoformat',
  'technology',
  'tecnologia',
];

const FULL_PRICE_KEYS = [
  'pricefull',
  'fullprice',
  'precointeira',
  'preçointeira',
  'valorinteira',
  'inteira',
  'price',
  'preco',
  'preço',
  'valor',
];

const HALF_PRICE_KEYS = [
  'pricehalf',
  'halfprice',
  'precomeia',
  'preçomeia',
  'valormeia',
  'meiaentrada',
  'meia',
];

type SessionCandidate = {
  title: string;
  session: CinemaSessionExtraction;
};

function resolveMoment(
  rawDate: string | null,
  rawTime: string | null,
): ExtractedMoment | null {
  const fromDate = splitDateTime(rawDate);
  if (fromDate) {
    return fromDate;
  }

  const fromTime = splitDateTime(rawTime);
  if (fromTime) {
    return fromTime;
  }

  if (rawDate && rawTime) {
    return { date: rawDate, startTime: rawTime };
  }

  return null;
}

function buildSession(
  record: Record<string, unknown>,
): CinemaSessionExtraction | null {
  const moment = resolveMoment(
    pickString(record, DATE_KEYS),
    pickString(record, TIME_KEYS),
  );

  if (!moment) {
    return null;
  }

  return {
    date: moment.date,
    startTime: moment.startTime,
    room: pickString(record, ROOM_KEYS),
    format: pickString(record, FORMAT_KEYS),
    priceFullCents: parseAmountToCents(pickString(record, FULL_PRICE_KEYS)),
    priceHalfCents: parseAmountToCents(pickString(record, HALF_PRICE_KEYS)),
  };
}

// Sessions frequently sit under the film that owns them, so the closest title
// seen on the way down is what names them.
function walk(
  value: unknown,
  inheritedTitle: string | null,
  depth: number,
  candidates: SessionCandidate[],
): void {
  if (depth > MAX_WALK_DEPTH || candidates.length >= MAX_CANDIDATES) {
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, inheritedTitle, depth + 1, candidates);
    }
    return;
  }

  if (!isRecord(value)) {
    return;
  }

  const title = pickString(value, TITLE_KEYS) ?? inheritedTitle;
  const session = title ? buildSession(value) : null;

  if (session && title) {
    candidates.push({ title, session });
    return;
  }

  for (const nested of Object.values(value)) {
    walk(nested, title, depth + 1, candidates);
  }
}

function groupByTitle(candidates: SessionCandidate[]): CinemaFilmExtraction[] {
  const films = new Map<string, CinemaFilmExtraction>();

  for (const candidate of candidates) {
    const key = candidate.title.trim().toLowerCase();
    const existing = films.get(key);

    if (existing) {
      existing.sessions.push(candidate.session);
      continue;
    }

    films.set(key, {
      title: candidate.title.trim(),
      synopsis: null,
      durationMinutes: null,
      ageRating: null,
      ticketUrl: null,
      posterUrl: null,
      sessions: [candidate.session],
    });
  }

  return [...films.values()];
}

@Injectable()
export class EmbeddedJsonReader extends StructuredDataReader {
  readonly name = 'embedded-json';

  read(document: HtmlDocument): CinemaExtractionOutput | null {
    const candidates: SessionCandidate[] = [];

    for (const payload of readScriptPayloads(document, EMBEDDED_JSON_SELECTOR)) {
      walk(parseJsonPayload(payload), null, 0, candidates);
    }

    if (candidates.length === 0) {
      return null;
    }

    return { films: groupByTitle(candidates) };
  }
}
