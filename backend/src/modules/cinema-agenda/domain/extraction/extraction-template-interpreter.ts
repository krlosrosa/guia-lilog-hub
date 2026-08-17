import { load, type Cheerio, type CheerioAPI } from 'cheerio';
import type { AnyNode } from 'domhandler';

import type {
  CinemaExtractionOutput,
  ExtractedFilm,
  ExtractedSession,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  TEMPLATE_DEFINITION_INVALID_REASON,
  TEMPLATE_RESOURCE_LIMIT_REASON,
  TemplateDefinitionInvalidError,
  TemplateResourceLimitError,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template.errors';
import {
  MAX_TEMPLATE_EXECUTION_MS,
  MAX_TEMPLATE_NODES_VISITED,
  parseExtractionTemplateDefinition,
  type ExtractionTemplateDefinition,
  type TemplateField,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';
import {
  transformTemplateDate,
  transformTemplateInt,
  transformTemplatePrice,
  transformTemplateTime,
} from '~/modules/cinema-agenda/domain/programming-normalizer.service';

export type TemplateInterpretationInput = {
  html: string;
  definition: ExtractionTemplateDefinition | unknown;
  weekStart: string;
  sourceUrl: string;
};

type VisitTracker = {
  visited: number;
  startedAt: number;
};

function assertWithinLimits(tracker: VisitTracker, limit: string): void {
  if (Date.now() - tracker.startedAt > MAX_TEMPLATE_EXECUTION_MS) {
    throw new TemplateResourceLimitError(TEMPLATE_RESOURCE_LIMIT_REASON, limit);
  }

  tracker.visited += 1;
  if (tracker.visited > MAX_TEMPLATE_NODES_VISITED) {
    throw new TemplateResourceLimitError(TEMPLATE_RESOURCE_LIMIT_REASON, limit);
  }
}

function readRawField(
  root: Cheerio<AnyNode>,
  field: TemplateField,
  tracker: VisitTracker,
): string | null {
  assertWithinLimits(tracker, 'node_visit');

  const matches = root.find(field.selector);
  if (matches.length === 0) {
    return null;
  }

  const element = matches.first();
  const raw = field.attr
    ? (element.attr(field.attr)?.trim() ?? null)
    : element.text().trim();

  if (!raw) {
    return null;
  }

  return raw;
}

function applyTransform(
  raw: string,
  transform: TemplateField['transform'],
  weekStart: string,
  sourceUrl: string,
): string | number | null {
  switch (transform) {
    case undefined:
    case 'trim':
      return raw.trim();
    case 'int':
      return transformTemplateInt(raw);
    case 'time':
      return transformTemplateTime(raw);
    case 'date':
      return transformTemplateDate(raw, weekStart);
    case 'price':
      return transformTemplatePrice(raw);
    case 'absoluteUrl':
      try {
        return new URL(raw, sourceUrl).href;
      } catch {
        return null;
      }
    default:
      return raw.trim();
  }
}

function readStringField(
  root: Cheerio<AnyNode>,
  field: TemplateField | undefined,
  weekStart: string,
  sourceUrl: string,
  tracker: VisitTracker,
): string | null {
  if (!field) {
    return null;
  }

  const raw = readRawField(root, field, tracker);
  if (!raw) {
    return null;
  }

  const transformed = applyTransform(raw, field.transform ?? 'trim', weekStart, sourceUrl);
  if (transformed === null) {
    return null;
  }

  return String(transformed).trim() || null;
}

function readNumberField(
  root: Cheerio<AnyNode>,
  field: TemplateField | undefined,
  weekStart: string,
  sourceUrl: string,
  tracker: VisitTracker,
): number | null {
  if (!field) {
    return null;
  }

  const raw = readRawField(root, field, tracker);
  if (!raw) {
    return null;
  }

  const transformed = applyTransform(raw, field.transform ?? 'price', weekStart, sourceUrl);
  if (typeof transformed === 'number') {
    return transformed;
  }

  return transformTemplatePrice(raw);
}

function readIntField(
  root: Cheerio<AnyNode>,
  field: TemplateField | undefined,
  weekStart: string,
  sourceUrl: string,
  tracker: VisitTracker,
): number | null {
  if (!field) {
    return null;
  }

  const raw = readRawField(root, field, tracker);
  if (!raw) {
    return null;
  }

  const transformed = applyTransform(raw, field.transform ?? 'int', weekStart, sourceUrl);
  return typeof transformed === 'number' ? transformed : transformTemplateInt(raw);
}

function resolveSessionDate(
  sessionRoot: Cheerio<AnyNode>,
  definition: ExtractionTemplateDefinition,
  weekStart: string,
  sourceUrl: string,
  defaultDate: string | null,
  tracker: VisitTracker,
): string | null {
  if (defaultDate) {
    return defaultDate;
  }

  return readStringField(
    sessionRoot,
    definition.session.date,
    weekStart,
    sourceUrl,
    tracker,
  );
}

function extractSession(
  sessionRoot: Cheerio<AnyNode>,
  definition: ExtractionTemplateDefinition,
  weekStart: string,
  sourceUrl: string,
  defaultDate: string | null,
  tracker: VisitTracker,
): ExtractedSession | null {
  const startTime = readStringField(
    sessionRoot,
    definition.session.startTime,
    weekStart,
    sourceUrl,
    tracker,
  );
  if (!startTime) {
    return null;
  }

  const sessionDate = resolveSessionDate(
    sessionRoot,
    definition,
    weekStart,
    sourceUrl,
    defaultDate,
    tracker,
  );
  if (!sessionDate) {
    return null;
  }

  return {
    date: sessionDate,
    startTime,
    room: readStringField(sessionRoot, definition.session.room, weekStart, sourceUrl, tracker),
    format: readStringField(
      sessionRoot,
      definition.session.format,
      weekStart,
      sourceUrl,
      tracker,
    ),
    priceFullCents: readNumberField(
      sessionRoot,
      definition.session.priceFull,
      weekStart,
      sourceUrl,
      tracker,
    ),
    priceHalfCents: readNumberField(
      sessionRoot,
      definition.session.priceHalf,
      weekStart,
      sourceUrl,
      tracker,
    ),
  };
}

function extractFilm(
  $: CheerioAPI,
  filmRoot: Cheerio<AnyNode>,
  definition: ExtractionTemplateDefinition,
  weekStart: string,
  sourceUrl: string,
  defaultDate: string | null,
  tracker: VisitTracker,
): ExtractedFilm | null {
  const title = readStringField(
    filmRoot,
    definition.film.title,
    weekStart,
    sourceUrl,
    tracker,
  );
  if (!title) {
    return null;
  }

  const sessions: ExtractedSession[] = [];
  filmRoot.find(definition.sessionContainer.selector).each((_index, element) => {
    const session = extractSession(
      $(element),
      definition,
      weekStart,
      sourceUrl,
      defaultDate,
      tracker,
    );
    if (session) {
      sessions.push(session);
    }
  });

  return {
    title,
    synopsis: readStringField(
      filmRoot,
      definition.film.synopsis,
      weekStart,
      sourceUrl,
      tracker,
    ),
    durationMinutes: readIntField(
      filmRoot,
      definition.film.durationMinutes,
      weekStart,
      sourceUrl,
      tracker,
    ),
    ageRating: readStringField(
      filmRoot,
      definition.film.ageRating,
      weekStart,
      sourceUrl,
      tracker,
    ),
    ticketUrl: readStringField(
      filmRoot,
      definition.film.ticketUrl,
      weekStart,
      sourceUrl,
      tracker,
    ),
    posterUrl: readStringField(
      filmRoot,
      definition.film.posterUrl,
      weekStart,
      sourceUrl,
      tracker,
    ),
    sessions,
  };
}

function extractFilmsFromScope(
  $: CheerioAPI,
  scope: Cheerio<AnyNode>,
  definition: ExtractionTemplateDefinition,
  weekStart: string,
  sourceUrl: string,
  defaultDate: string | null,
  tracker: VisitTracker,
): ExtractedFilm[] {
  const films: ExtractedFilm[] = [];

  scope.find(definition.filmContainer.selector).each((_index, element) => {
    const film = extractFilm(
      $,
      $(element),
      definition,
      weekStart,
      sourceUrl,
      defaultDate,
      tracker,
    );
    if (film) {
      films.push(film);
    }
  });

  return films;
}

export class ExtractionTemplateInterpreter {
  interpret(input: TemplateInterpretationInput): CinemaExtractionOutput {
    let definition: ExtractionTemplateDefinition;
    try {
      definition = parseExtractionTemplateDefinition(input.definition);
    } catch {
      throw new TemplateDefinitionInvalidError(TEMPLATE_DEFINITION_INVALID_REASON);
    }

    const tracker: VisitTracker = {
      visited: 0,
      startedAt: Date.now(),
    };

    const $ = load(input.html);
    const films: ExtractedFilm[] = [];

    if (definition.dayContainer) {
      $(definition.dayContainer.selector).each((_index, dayElement) => {
        const dayRoot = $(dayElement);
        const defaultDate = readStringField(
          dayRoot,
          definition.dayContainer!.date,
          input.weekStart,
          input.sourceUrl,
          tracker,
        );

        films.push(
          ...extractFilmsFromScope(
            $,
            dayRoot,
            definition,
            input.weekStart,
            input.sourceUrl,
            defaultDate,
            tracker,
          ),
        );
      });

      return { films };
    }

    films.push(
      ...extractFilmsFromScope(
        $,
        $.root(),
        definition,
        input.weekStart,
        input.sourceUrl,
        null,
        tracker,
      ),
    );

    return { films };
  }
}
