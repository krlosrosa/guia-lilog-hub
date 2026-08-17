import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Element } from 'domhandler';

import type {
  ExtractedFilm,
  ExtractedProgramming,
  ExtractedSession,
} from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { normalizeExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import {
  type FieldKind,
  isDescendantOf,
  locateValueNodes,
  loadHtmlDocument,
  lowestCommonAncestor,
  type LocatedNode,
} from '~/modules/cinema-agenda/domain/extraction/dom-value-locator';
import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import type { ExtractionTemplateDefinition } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';
import {
  buildContainerSelector,
  buildRelativeSelector,
  inferTransformForField,
} from '~/modules/cinema-agenda/domain/extraction/selector-builder';

export type TemplateInductionInput = {
  html: string;
  sourceUrl: string;
  weekStart: string;
  programming: ExtractedProgramming;
};

export type TemplateInductionResult = {
  definition: ExtractionTemplateDefinition;
  selfCheckScore: number;
  filmsCount: number;
  sessionsCount: number;
};

type FieldBinding = {
  field: FieldKind;
  nodes: LocatedNode[];
};

function countFilledFields(programming: ExtractedProgramming): number {
  let total = 0;

  for (const film of programming.films) {
    for (const field of [
      'title',
      'synopsis',
      'durationMinutes',
      'ageRating',
      'ticketUrl',
      'posterUrl',
    ] as const) {
      const value = film[field];
      if (value !== null && value !== undefined) {
        if (typeof value !== 'string' || value.trim().length > 0) {
          total += 1;
        }
      }
    }

    for (const session of film.sessions) {
      for (const field of [
        'date',
        'startTime',
        'room',
        'format',
        'priceFullCents',
        'priceHalfCents',
      ] as const) {
        const value = session[field];
        if (value !== null && value !== undefined) {
          if (typeof value !== 'string' || value.trim().length > 0) {
            total += 1;
          }
        }
      }
    }
  }

  return total;
}

function sessionKey(date: string, startTime: string): string {
  return `${date}|${startTime}`;
}

function compareReplayToProgramming(
  replay: ExtractedProgramming,
  expected: ExtractedProgramming,
): { matched: number; total: number } {
  let matched = 0;
  let total = 0;

  const replayFilms = new Map(
    replay.films.map((film) => [film.title.trim(), film]),
  );

  for (const expectedFilm of expected.films) {
    const replayFilm = replayFilms.get(expectedFilm.title.trim());
    const filmFields: Array<keyof ExtractedFilm> = [
      'title',
      'synopsis',
      'durationMinutes',
      'ageRating',
      'ticketUrl',
      'posterUrl',
    ];

    for (const field of filmFields) {
      const value = expectedFilm[field];
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value === 'string' && value.trim().length === 0) {
        continue;
      }

      total += 1;
      if (replayFilm && replayFilm[field] === value) {
        matched += 1;
      }
    }

    if (!replayFilm) {
      continue;
    }

    const replaySessions = new Map(
      replayFilm.sessions.map((session) => [
        sessionKey(session.date, session.startTime),
        session,
      ]),
    );

    for (const expectedSession of expectedFilm.sessions) {
      const key = sessionKey(expectedSession.date, expectedSession.startTime);
      const replaySession = replaySessions.get(key);
      const sessionFields: Array<keyof ExtractedSession> = [
        'date',
        'startTime',
        'room',
        'format',
        'priceFullCents',
        'priceHalfCents',
      ];

      for (const field of sessionFields) {
        const value = expectedSession[field];
        if (value === null || value === undefined) {
          continue;
        }
        if (typeof value === 'string' && value.trim().length === 0) {
          continue;
        }

        total += 1;
        if (replaySession && replaySession[field] === value) {
          matched += 1;
        }
      }
    }
  }

  return { matched, total };
}

function filterNodesWithinScope(
  $: ReturnType<typeof loadHtmlDocument>,
  scope: Element,
  nodes: LocatedNode[],
): LocatedNode[] {
  return nodes.filter(
    (node) =>
      node.element === scope ||
      isDescendantOf($, node.element, scope),
  );
}

function resolveSessionRoot(
  $: ReturnType<typeof loadHtmlDocument>,
  sessionBindings: FieldBinding[],
): Element | null {
  const startBinding = sessionBindings.find(
    (binding) => binding.field === 'startTime',
  );
  const startNode = startBinding?.nodes[0];
  if (!startNode) {
    return null;
  }

  const supportingNodes = sessionBindings
    .filter(
      (binding) =>
        binding.field !== 'startTime' && binding.field !== 'sessionDate',
    )
    .flatMap((binding) => binding.nodes.map((node) => node.element));

  if (supportingNodes.length > 0) {
    return lowestCommonAncestor($, [startNode.element, ...supportingNodes]);
  }

  const parent = startNode.element.parent;
  if (parent && parent.type === 'tag') {
    return parent;
  }

  return startNode.element;
}

function toTemplateField(
  $: ReturnType<typeof loadHtmlDocument>,
  scope: Element,
  binding: FieldBinding,
) {
  const node = binding.nodes[0];
  if (!node) {
    return null;
  }

  const selector = buildRelativeSelector($, scope, node.element);
  if (!selector || selector === ':scope') {
    return null;
  }

  const transform = inferTransformForField(binding.field);
  return {
    selector,
    ...(node.source === 'attr' && node.attrName ? { attr: node.attrName } : {}),
    ...(transform ? { transform } : {}),
  };
}

function collectFilmBindings(
  $: ReturnType<typeof loadHtmlDocument>,
  film: ExtractedFilm,
  weekStart: string,
  sourceUrl: string,
): FieldBinding[] {
  const bindings: FieldBinding[] = [
    {
      field: 'title',
      nodes: locateValueNodes($, film.title, 'title', weekStart, sourceUrl),
    },
  ];

  const optionalFields: Array<{ field: FieldKind; value: unknown }> = [
    { field: 'synopsis', value: film.synopsis },
    { field: 'durationMinutes', value: film.durationMinutes },
    { field: 'ageRating', value: film.ageRating },
    { field: 'ticketUrl', value: film.ticketUrl },
    { field: 'posterUrl', value: film.posterUrl },
  ];

  for (const { field, value } of optionalFields) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && value.trim().length === 0) {
      continue;
    }

    bindings.push({
      field,
      nodes: locateValueNodes($, value, field, weekStart, sourceUrl),
    });
  }

  return bindings.filter((binding) => binding.nodes.length > 0);
}

function collectSessionBindings(
  $: ReturnType<typeof loadHtmlDocument>,
  session: ExtractedSession,
  weekStart: string,
  sourceUrl: string,
): FieldBinding[] {
  const bindings: FieldBinding[] = [
    {
      field: 'startTime',
      nodes: locateValueNodes($, session.startTime, 'startTime', weekStart, sourceUrl),
    },
  ];

  const optionalFields: Array<{ field: FieldKind; value: unknown }> = [
    { field: 'sessionDate', value: session.date },
    { field: 'room', value: session.room },
    { field: 'format', value: session.format },
    { field: 'priceFullCents', value: session.priceFullCents },
    { field: 'priceHalfCents', value: session.priceHalfCents },
  ];

  for (const { field, value } of optionalFields) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && value.trim().length === 0) {
      continue;
    }

    bindings.push({
      field,
      nodes: locateValueNodes($, value, field, weekStart, sourceUrl),
    });
  }

  return bindings.filter((binding) => binding.nodes.length > 0);
}

@Injectable()
export class ExtractionTemplateInductionService {
  constructor(
    private readonly interpreter: ExtractionTemplateInterpreter,
    private readonly configService: ConfigService,
  ) {}

  induce(input: TemplateInductionInput): TemplateInductionResult | null {
    const { programming } = input;
    const films = programming.films;
    const sessionsCount = films.reduce(
      (total, film) => total + film.sessions.length,
      0,
    );

    if (films.length < 2 || sessionsCount < 2) {
      return null;
    }

    const $ = loadHtmlDocument(input.html);
    const filmRoots: Element[] = [];
    const sessionRoots: Element[] = [];

    for (const film of films) {
      const filmBindings = collectFilmBindings(
        $,
        film,
        input.weekStart,
        input.sourceUrl,
      );
      const titleBinding = filmBindings.find((binding) => binding.field === 'title');
      if (!titleBinding || titleBinding.nodes.length === 0) {
        return null;
      }

      const filmRoot = lowestCommonAncestor(
        $,
        filmBindings.flatMap((binding) => binding.nodes.map((node) => node.element)),
      );
      if (!filmRoot) {
        return null;
      }
      filmRoots.push(filmRoot);

      for (const session of film.sessions) {
        const sessionBindings = collectSessionBindings(
          $,
          session,
          input.weekStart,
          input.sourceUrl,
        );
        const startBinding = sessionBindings.find(
          (binding) => binding.field === 'startTime',
        );
        if (!startBinding || startBinding.nodes.length === 0) {
          return null;
        }

        const sessionRoot = resolveSessionRoot($, sessionBindings);
        if (!sessionRoot) {
          return null;
        }
        sessionRoots.push(sessionRoot);
      }
    }

    const filmContainerSelector = buildContainerSelector($, filmRoots);
    const sessionContainerSelector = buildContainerSelector($, sessionRoots);
    if (!filmContainerSelector || !sessionContainerSelector) {
      return null;
    }

    const referenceFilmRoot = filmRoots[0]!;
    const referenceSessionRoot = sessionRoots[0]!;
    const referenceFilm = films[0]!;
    const referenceSession = referenceFilm.sessions[0]!;

    const filmBindings = collectFilmBindings(
      $,
      referenceFilm,
      input.weekStart,
      input.sourceUrl,
    );
    const sessionBindings = collectSessionBindings(
      $,
      referenceSession,
      input.weekStart,
      input.sourceUrl,
    ).map((binding) => ({
      ...binding,
      nodes: filterNodesWithinScope($, referenceSessionRoot, binding.nodes),
    }));

    const titleBinding = filmBindings.find((binding) => binding.field === 'title');
    const startBinding = sessionBindings.find(
      (binding) => binding.field === 'startTime',
    );
    if (!titleBinding || !startBinding) {
      return null;
    }

    const titleField = toTemplateField($, referenceFilmRoot, titleBinding);
    const startTimeField = toTemplateField($, referenceSessionRoot, startBinding);

    if (!titleField || !startTimeField) {
      return null;
    }

    const definition: ExtractionTemplateDefinition = {
      schemaVersion: 1,
      filmContainer: { selector: filmContainerSelector },
      film: {
        title: titleField,
      },
      sessionContainer: { selector: sessionContainerSelector },
      session: {
        startTime: startTimeField,
      },
    };

    for (const binding of filmBindings) {
      if (binding.field === 'title') {
        continue;
      }

      const field = toTemplateField($, referenceFilmRoot, binding);
      if (!field) {
        continue;
      }

      switch (binding.field) {
        case 'synopsis':
          definition.film.synopsis = field;
          break;
        case 'durationMinutes':
          definition.film.durationMinutes = field;
          break;
        case 'ageRating':
          definition.film.ageRating = field;
          break;
        case 'ticketUrl':
          definition.film.ticketUrl = field;
          break;
        case 'posterUrl':
          definition.film.posterUrl = field;
          break;
        default:
          break;
      }
    }

    for (const binding of sessionBindings) {
      if (binding.field === 'startTime') {
        continue;
      }

      const field = toTemplateField($, referenceSessionRoot, binding);
      if (!field) {
        continue;
      }

      switch (binding.field) {
        case 'sessionDate':
          definition.session.date = field;
          break;
        case 'room':
          definition.session.room = field;
          break;
        case 'format':
          definition.session.format = field;
          break;
        case 'priceFullCents':
          definition.session.priceFull = field;
          break;
        case 'priceHalfCents':
          definition.session.priceHalf = field;
          break;
        default:
          break;
      }
    }

    const replay = this.interpreter.interpret({
      html: input.html,
      sourceUrl: input.sourceUrl,
      weekStart: input.weekStart,
      definition,
    });

    const comparison = compareReplayToProgramming(
      normalizeExtractedProgramming(replay),
      programming,
    );
    const totalFields = comparison.total || countFilledFields(programming);
    const selfCheckScore =
      totalFields === 0 ? 0 : comparison.matched / totalFields;

    const minScore = this.configService.get<number>(
      'CINEMA_TEMPLATE_MIN_SELF_CHECK_PROPOSAL',
      0.7,
    );

    if (selfCheckScore < minScore) {
      return null;
    }

    return {
      definition,
      selfCheckScore,
      filmsCount: films.length,
      sessionsCount,
    };
  }
}
