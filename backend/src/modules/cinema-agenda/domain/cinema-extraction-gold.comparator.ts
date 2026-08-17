import type { ExtractedProgramming } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';

export type CinemaGoldExpectedFixture = {
  weekStart: string;
  films: Array<{
    title: string;
    ticketUrl?: string | null;
    sessions: Array<{
      date: string;
      startTime: string;
      priceFullCents?: number | null;
      priceHalfCents?: number | null;
    }>;
  }>;
};

export type CinemaGoldFieldMetric =
  | 'title'
  | 'session_date'
  | 'start_time'
  | 'priceFullCents'
  | 'priceHalfCents'
  | 'ticketUrl';

export type CinemaGoldComparisonResult = {
  byField: Record<CinemaGoldFieldMetric, { matched: number; total: number }>;
  hallucinations: number;
  accuracy: number;
  failures: string[];
};

const FIELD_METRICS: CinemaGoldFieldMetric[] = [
  'title',
  'session_date',
  'start_time',
  'priceFullCents',
  'priceHalfCents',
  'ticketUrl',
];

function emptyFieldMetrics(): CinemaGoldComparisonResult['byField'] {
  return FIELD_METRICS.reduce(
    (acc, field) => {
      acc[field] = { matched: 0, total: 0 };
      return acc;
    },
    {} as CinemaGoldComparisonResult['byField'],
  );
}

function sessionKey(date: string, startTime: string): string {
  return `${date}|${startTime}`;
}

function isFilled(value: unknown): boolean {
  return value !== null && value !== undefined;
}

function recordField(
  byField: CinemaGoldComparisonResult['byField'],
  field: CinemaGoldFieldMetric,
  matched: boolean,
): void {
  byField[field].total += 1;
  if (matched) {
    byField[field].matched += 1;
  }
}

function compareNullableField(
  actual: unknown,
  expected: unknown,
): { matched: boolean; hallucinated: boolean } {
  const expectedFilled = isFilled(expected);
  const actualFilled = isFilled(actual);

  if (!expectedFilled && actualFilled) {
    return { matched: false, hallucinated: true };
  }

  if (!expectedFilled && !actualFilled) {
    return { matched: true, hallucinated: false };
  }

  return {
    matched: actual === expected,
    hallucinated: false,
  };
}

export function programmingToGoldExpected(
  programming: ExtractedProgramming,
  weekStart: string,
): CinemaGoldExpectedFixture {
  return {
    weekStart,
    films: programming.films.map((film) => ({
      title: film.title,
      ticketUrl: film.ticketUrl,
      sessions: film.sessions.map((session) => ({
        date: session.date,
        startTime: session.startTime,
        priceFullCents: session.priceFullCents,
        priceHalfCents: session.priceHalfCents,
      })),
    })),
  };
}

export function compareCinemaExtractionGold(
  actual: ExtractedProgramming,
  expected: CinemaGoldExpectedFixture,
  fixtureId: string,
): CinemaGoldComparisonResult {
  const byField = emptyFieldMetrics();
  const failures: string[] = [];
  let hallucinations = 0;
  let matchedFields = 0;
  let totalFields = 0;

  const actualFilmsByTitle = new Map(
    actual.films.map((film) => [film.title.trim(), film]),
  );
  const matchedActualTitles = new Set<string>();

  for (const expectedFilm of expected.films) {
    const actualFilm = actualFilmsByTitle.get(expectedFilm.title.trim());
    recordField(byField, 'title', Boolean(actualFilm));
    totalFields += 1;
    if (actualFilm) {
      matchedFields += 1;
      matchedActualTitles.add(actualFilm.title.trim());
    } else {
      failures.push(`${fixtureId}: missing film "${expectedFilm.title}"`);
      continue;
    }

    const ticketComparison = compareNullableField(
      actualFilm.ticketUrl,
      expectedFilm.ticketUrl ?? null,
    );
    recordField(byField, 'ticketUrl', ticketComparison.matched);
    totalFields += 1;
    if (ticketComparison.matched) matchedFields += 1;
    if (ticketComparison.hallucinated) {
      hallucinations += 1;
      failures.push(`${fixtureId}: hallucinated ticketUrl for "${expectedFilm.title}"`);
    }

    const actualSessions = new Map(
      actualFilm.sessions.map((session) => [
        sessionKey(session.date, session.startTime),
        session,
      ]),
    );
    const matchedSessionKeys = new Set<string>();

    for (const expectedSession of expectedFilm.sessions) {
      const key = sessionKey(expectedSession.date, expectedSession.startTime);
      const actualSession = actualSessions.get(key);

      recordField(byField, 'session_date', Boolean(actualSession));
      recordField(byField, 'start_time', Boolean(actualSession));
      totalFields += 2;
      if (actualSession) {
        matchedFields += 2;
        matchedSessionKeys.add(key);
      } else {
        failures.push(
          `${fixtureId}: missing session ${expectedSession.date} ${expectedSession.startTime} for "${expectedFilm.title}"`,
        );
        continue;
      }

      for (const priceField of ['priceFullCents', 'priceHalfCents'] as const) {
        const comparison = compareNullableField(
          actualSession[priceField],
          expectedSession[priceField] ?? null,
        );
        recordField(byField, priceField, comparison.matched);
        totalFields += 1;
        if (comparison.matched) matchedFields += 1;
        if (comparison.hallucinated) {
          hallucinations += 1;
          failures.push(
            `${fixtureId}: hallucinated ${priceField} for session ${key}`,
          );
        }
      }
    }

    for (const session of actualFilm.sessions) {
      const key = sessionKey(session.date, session.startTime);
      if (matchedSessionKeys.has(key)) {
        continue;
      }
      hallucinations += 1;
      failures.push(`${fixtureId}: unexpected session ${key} for "${expectedFilm.title}"`);
    }
  }

  for (const film of actual.films) {
    if (!matchedActualTitles.has(film.title.trim())) {
      hallucinations += 1;
      failures.push(`${fixtureId}: unexpected film "${film.title}"`);
    }
  }

  const accuracy =
    totalFields === 0
      ? hallucinations === 0
        ? 1
        : 0
      : matchedFields / totalFields;

  return {
    byField,
    hallucinations,
    accuracy,
    failures,
  };
}

/** Compares template replay against the LLM reference (induction parity gate). */
export function compareProgrammingParity(
  templateReplay: ExtractedProgramming,
  llmReference: ExtractedProgramming,
  fixtureId: string,
  weekStart: string,
): CinemaGoldComparisonResult {
  const referenceFixture = programmingToGoldExpected(llmReference, weekStart);
  const result = compareCinemaExtractionGold(
    templateReplay,
    referenceFixture,
    fixtureId,
  );

  return {
    ...result,
    failures: result.failures.map((failure) =>
      failure.replace(`${fixtureId}:`, `${fixtureId} [induction parity]:`),
    ),
  };
}

export function mergeGoldComparisonResults(
  results: CinemaGoldComparisonResult[],
): CinemaGoldComparisonResult {
  const byField = emptyFieldMetrics();
  const failures: string[] = [];
  let hallucinations = 0;
  let matchedFields = 0;
  let totalFields = 0;

  for (const result of results) {
    hallucinations += result.hallucinations;
    failures.push(...result.failures);

    for (const field of FIELD_METRICS) {
      byField[field].matched += result.byField[field].matched;
      byField[field].total += result.byField[field].total;
      matchedFields += result.byField[field].matched;
      totalFields += result.byField[field].total;
    }
  }

  return {
    byField,
    hallucinations,
    accuracy:
      totalFields === 0
        ? hallucinations === 0
          ? 1
          : 0
        : matchedFields / totalFields,
    failures,
  };
}
