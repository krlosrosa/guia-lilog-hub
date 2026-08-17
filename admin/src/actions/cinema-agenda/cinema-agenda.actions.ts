'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';

import { listCityCurationEstablishments } from '~/actions/taxonomy-city/curation.actions';
import {
  mapCinemaAgendaReasonToMessage,
  CINEMA_AGENDA_NOT_FOUND_REASON,
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_ALREADY_EXISTS_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
  CINEMA_NOT_FOUND_REASON,
  CINEMA_PROGRAMMING_URL_INVALID_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';
import type {
  CinemaAgendaListPageData,
  CinemaDto,
  CinemaRegistrationEstablishmentOption,
  CinemaRegistrationPageData,
  CinemaWeekOverviewItemDto,
  CollectionRunDto,
  CinemaAgendaFilmDto,
  CinemaAgendaFilmWithPosterDto,
  ProposedTemplateDto,
  SaveWeeklyAgendaInput,
  SetAgendaStatusInput,
  StartCollectionInput,
  WeeklyAgendaDto,
} from '~/features/cinema-agenda/cinema-agenda.types';
import {
  agendaHasHumanEdits,
  countHumanEdits,
  normalizeDraftFilms,
  resolveCinemaPosterPublicUrl,
  shouldShowTemplateDegradationWarning,
} from '~/features/cinema-agenda/cinema-agenda.helpers';
import type {
  CinemaCollectionPageData,
  CinemaReviewPageData,
  ExtractionLayer,
} from '~/features/cinema-agenda/cinema-agenda.types';
import {
  REPLACE_SEARCH_PARAM,
  RUN_SEARCH_PARAM,
} from '~/features/cinema-agenda/cinema-agenda.types';
import {
  loadCinemaAgendaPageContext,
  readCitySearchParam,
  readWeekSearchParam,
} from '~/features/cinema-agenda/load-cinema-agenda-context';
import { addWeeksToWeekStart } from '~/features/cinema-agenda/cinema-week.util';
import {
  DomainActionError,
  type ActionResult,
  runAction,
} from '~/lib/action-result';
import {
  apiClient,
  apiMutateJson,
  apiRaw,
  readApiErrorPayload,
  type ApiErrorPayload,
} from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

const CINEMA_AGENDA_BASE = '/v1/franchisee/cinema-agenda';
const AGENDA_CINEMA_PATH = '/agenda-cinema';

function extractReason(payload: ApiErrorPayload): string | undefined {
  if (typeof payload.reason === 'string') {
    return payload.reason;
  }

  if (
    payload.message &&
    typeof payload.message === 'object' &&
    !Array.isArray(payload.message) &&
    'reason' in payload.message &&
    typeof payload.message.reason === 'string'
  ) {
    return payload.message.reason;
  }

  return undefined;
}

function extractApiErrorMessage(payload: ApiErrorPayload): string | undefined {
  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message;
  }

  if (Array.isArray(payload.message)) {
    const lines = payload.message.filter(
      (entry): entry is string =>
        typeof entry === 'string' && entry.trim().length > 0,
    );
    if (lines.length > 0) {
      return lines.join(' ');
    }
  }

  return undefined;
}

function throwCinemaAgendaFailure(
  payload: ApiErrorPayload,
  status: number,
): never {
  const reason = extractReason(payload);
  const validationMessage = extractApiErrorMessage(payload);
  throw new DomainActionError(
    reason
      ? mapCinemaAgendaReasonToMessage(reason)
      : (validationMessage ?? mapCinemaAgendaReasonToMessage(undefined)),
    {
      reason,
      statusCode: status,
    },
  );
}

type BackendCinemaWeekOverviewItem = {
  id: string;
  name: string;
  establishmentId: string | null;
  addressLine: string | null;
  programmingUrl: string | null;
  agendaStatus: 'DRAFT' | 'FINALIZED' | 'NONE';
  filmsCount: number;
  sessionsCount: number;
  lastCollection: {
    runId: string;
    status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
    finishedAt: string | null;
    extractionLayer: ExtractionLayer | null;
    templateVersion: number | null;
  } | null;
};

function mapCinemaWeekOverviewItem(
  item: BackendCinemaWeekOverviewItem,
): CinemaWeekOverviewItemDto {
  return {
    id: item.id,
    name: item.name,
    establishmentId: item.establishmentId,
    addressLine: item.addressLine,
    programmingUrl: item.programmingUrl,
    agendaStatus: item.agendaStatus,
    filmsCount: item.filmsCount,
    sessionsCount: item.sessionsCount,
    lastCollection: item.lastCollection
      ? {
          runId: item.lastCollection.runId,
          status: item.lastCollection.status,
          finishedAt: item.lastCollection.finishedAt,
          extractionLayer: item.lastCollection.extractionLayer,
          templateVersion: item.lastCollection.templateVersion,
        }
      : null,
  };
}

export async function listCinemasWeekOverview(input: {
  cityId: string;
  weekStart: string;
}): Promise<{
  cinemas: CinemaWeekOverviewItemDto[];
  quotaUsed: number;
  quotaLimit: number;
}> {
  await assertFranchisee();

  const response = await apiClient.get<{
    cinemas: BackendCinemaWeekOverviewItem[];
    quotaUsed: number;
    quotaLimit: number;
  }>(
    `${CINEMA_AGENDA_BASE}/cinemas?cityId=${encodeURIComponent(input.cityId)}&weekStart=${encodeURIComponent(input.weekStart)}`,
  );

  return {
    cinemas: response.cinemas.map(mapCinemaWeekOverviewItem),
    quotaUsed: response.quotaUsed,
    quotaLimit: response.quotaLimit,
  };
}

export async function prefetchCinemaAgendaListPage(
  searchParams: Record<string, string | undefined> = {},
): Promise<CinemaAgendaListPageData> {
  const context = await loadCinemaAgendaPageContext(
    readCitySearchParam(searchParams),
    readWeekSearchParam(searchParams),
  );

  const overview = await listCinemasWeekOverview({
    cityId: context.cityId,
    weekStart: context.weekStart,
  });

  return {
    cityId: context.cityId,
    cityLabel: context.cityLabel,
    invalidCityFallback: context.invalidCityFallback,
    cities: context.cities,
    weekStart: context.weekStart,
    cinemas: overview.cinemas,
    quotaUsed: overview.quotaUsed,
    quotaLimit: overview.quotaLimit,
  };
}

export async function listCityEstablishmentsForCinemaRegistration(
  cityId: string,
): Promise<CinemaRegistrationEstablishmentOption[]> {
  await assertFranchisee();

  const result = await listCityCurationEstablishments({
    cityId,
    page: 1,
    limit: 100,
  });

  return result.data.map((item) => ({
    establishmentId: item.establishmentId,
    name: item.name,
    slug: item.slug,
  }));
}

export async function prefetchCinemaRegistrationPage(
  searchParams: Record<string, string | undefined> = {},
): Promise<CinemaRegistrationPageData> {
  const context = await loadCinemaAgendaPageContext(
    readCitySearchParam(searchParams),
    readWeekSearchParam(searchParams),
  );

  const establishments = await listCityEstablishmentsForCinemaRegistration(
    context.cityId,
  );

  return {
    cityId: context.cityId,
    cityLabel: context.cityLabel,
    invalidCityFallback: context.invalidCityFallback,
    cities: context.cities,
    establishments,
  };
}

export async function registerStandaloneCinema(input: {
  cityId: string;
  name: string;
  addressLine?: string | null;
  programmingUrl: string;
}): Promise<ActionResult<CinemaDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ cinema: CinemaDto }>(
      `${CINEMA_AGENDA_BASE}/cinemas`,
      'POST',
      {
        cityId: input.cityId,
        name: input.name.trim(),
        addressLine: input.addressLine?.trim() || null,
        programmingUrl: input.programmingUrl.trim(),
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (
        reason === CINEMA_ALREADY_EXISTS_REASON ||
        reason === CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON ||
        reason === CINEMA_CITY_SCOPE_FORBIDDEN_REASON ||
        reason === CINEMA_AGENDA_WEEK_INVALID_REASON ||
        reason === CINEMA_PROGRAMMING_URL_INVALID_REASON
      ) {
        throw new DomainActionError(mapCinemaAgendaReasonToMessage(reason), {
          reason,
          statusCode: result.status,
        });
      }
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
    return result.data.cinema;
  });
}

export async function registerLinkedCinema(input: {
  cityId: string;
  establishmentId: string;
  programmingUrl: string;
}): Promise<ActionResult<CinemaDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ cinema: CinemaDto }>(
      `${CINEMA_AGENDA_BASE}/cinemas`,
      'POST',
      {
        cityId: input.cityId,
        establishmentId: input.establishmentId,
        programmingUrl: input.programmingUrl.trim(),
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (
        reason === CINEMA_ALREADY_EXISTS_REASON ||
        reason === CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON ||
        reason === CINEMA_CITY_SCOPE_FORBIDDEN_REASON ||
        reason === CINEMA_PROGRAMMING_URL_INVALID_REASON
      ) {
        throw new DomainActionError(mapCinemaAgendaReasonToMessage(reason), {
          reason,
          statusCode: result.status,
        });
      }
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
    return result.data.cinema;
  });
}

function buildCityWeekQuery(cityId: string, weekStart: string): string {
  const searchParams = new URLSearchParams();
  searchParams.set('cityId', cityId);
  searchParams.set('weekStart', weekStart);
  return searchParams.toString();
}

export async function getWeeklyAgenda(input: {
  cityId: string;
  cinemaId: string;
  weekStart: string;
}): Promise<WeeklyAgendaDto | null> {
  await assertFranchisee();
  const query = buildCityWeekQuery(input.cityId, input.weekStart);
  const response = await apiRaw(
    `${CINEMA_AGENDA_BASE}/cinemas/${input.cinemaId}/agendas?${query}`,
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const payload = await readApiErrorPayload(response);
    throwCinemaAgendaFailure(payload, response.status);
  }

  const body = (await response.json()) as { agenda: WeeklyAgendaDto };
  return body.agenda;
}

export async function getWeeklyAgendaOrNotFound(input: {
  cityId: string;
  cinemaId: string;
  weekStart: string;
}): Promise<WeeklyAgendaDto> {
  const agenda = await getWeeklyAgenda(input);
  if (!agenda) {
    notFound();
  }
  return agenda;
}

export async function startCinemaCollection(
  input: StartCollectionInput,
): Promise<ActionResult<{ runId: string; status: CollectionRunDto['status'] }>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{
      runId: string;
      status: CollectionRunDto['status'];
    }>(
      `${CINEMA_AGENDA_BASE}/cinemas/${input.cinemaId}/collections`,
      'POST',
      {
        cityId: input.cityId,
        weekStart: input.weekStart,
        ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
        ...(input.forceAi ? { forceAi: true } : {}),
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (reason === CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON) {
        throw new DomainActionError(
          mapCinemaAgendaReasonToMessage(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON),
          {
            reason: CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
            statusCode: result.status,
          },
        );
      }
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    return result.data;
  });
}

export async function getCollectionRun(input: {
  cityId: string;
  runId: string;
}): Promise<CollectionRunDto | null> {
  await assertFranchisee();
  const searchParams = new URLSearchParams();
  searchParams.set('cityId', input.cityId);
  const response = await apiRaw(
    `${CINEMA_AGENDA_BASE}/collections/${input.runId}?${searchParams.toString()}`,
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const payload = await readApiErrorPayload(response);
    throwCinemaAgendaFailure(payload, response.status);
  }

  return (await response.json()) as CollectionRunDto;
}

export async function getCollectionRunOrNotFound(input: {
  cityId: string;
  runId: string;
}): Promise<CollectionRunDto> {
  const run = await getCollectionRun(input);
  if (!run) {
    notFound();
  }
  return run;
}

export async function saveWeeklyAgenda(
  input: SaveWeeklyAgendaInput,
): Promise<ActionResult<WeeklyAgendaDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ agenda: WeeklyAgendaDto }>(
      `${CINEMA_AGENDA_BASE}/cinemas/${input.cinemaId}/agendas`,
      'PUT',
      {
        cityId: input.cityId,
        weekStart: input.weekStart,
        films: input.films,
        collectionRunId: input.collectionRunId,
        replaceConfirmed: input.replaceConfirmed,
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (reason === CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON) {
        throw new DomainActionError(
          mapCinemaAgendaReasonToMessage(
            CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
          ),
          {
            reason: CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
            statusCode: result.status,
          },
        );
      }
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
    return result.data.agenda;
  });
}

async function findCinemaInOverview(input: {
  cityId: string;
  weekStart: string;
  cinemaId: string;
}): Promise<{ name: string } | null> {
  const overview = await listCinemasWeekOverview({
    cityId: input.cityId,
    weekStart: input.weekStart,
  });

  const cinema = overview.cinemas.find((item) => item.id === input.cinemaId);
  if (!cinema) {
    return null;
  }

  return { name: cinema.name };
}

export async function prefetchCinemaCollectionPage(input: {
  cinemaId: string;
  searchParams: Record<string, string | undefined>;
}): Promise<CinemaCollectionPageData> {
  const context = await loadCinemaAgendaPageContext(
    readCitySearchParam(input.searchParams),
    readWeekSearchParam(input.searchParams),
  );

  const overview = await listCinemasWeekOverview({
    cityId: context.cityId,
    weekStart: context.weekStart,
  });

  const cinema = overview.cinemas.find((item) => item.id === input.cinemaId);
  if (!cinema) {
    notFound();
  }

  const existingAgenda = await getWeeklyAgenda({
    cityId: context.cityId,
    cinemaId: input.cinemaId,
    weekStart: context.weekStart,
  });

  return {
    cityId: context.cityId,
    cityLabel: context.cityLabel,
    invalidCityFallback: context.invalidCityFallback,
    cities: context.cities,
    weekStart: context.weekStart,
    cinemaId: input.cinemaId,
    cinemaName: cinema.name,
    savedProgrammingUrl: cinema.programmingUrl,
    quotaUsed: overview.quotaUsed,
    quotaLimit: overview.quotaLimit,
    existingAgenda,
    hasHumanEdits: agendaHasHumanEdits(existingAgenda),
    humanEditCount: countHumanEdits(existingAgenda),
    existingSessionsCount:
      existingAgenda?.films.reduce(
        (total, film) => total + film.sessions.length,
        0,
      ) ?? 0,
  };
}

export async function prefetchCinemaReviewPage(input: {
  cinemaId: string;
  searchParams: Record<string, string | undefined>;
}): Promise<CinemaReviewPageData> {
  const context = await loadCinemaAgendaPageContext(
    readCitySearchParam(input.searchParams),
    readWeekSearchParam(input.searchParams),
  );

  const cinema = await findCinemaInOverview({
    cityId: context.cityId,
    weekStart: context.weekStart,
    cinemaId: input.cinemaId,
  });

  if (!cinema) {
    notFound();
  }

  const runId = input.searchParams[RUN_SEARCH_PARAM]?.trim() || null;
  const replaceConfirmed =
    input.searchParams[REPLACE_SEARCH_PARAM]?.trim() === '1';

  let initialFilms: CinemaAgendaFilmWithPosterDto[] = [];
  let collectionRunId: string | null = null;
  let sourceUrl: string | null = null;
  let extractionLayer: ExtractionLayer | null = null;
  let templateVersion: number | null = null;
  let forceAi = false;
  let collectionSummary: CinemaReviewPageData['collectionSummary'] = null;
  let proposedTemplate: ProposedTemplateDto | null = null;

  const overview = await listCinemasWeekOverview({
    cityId: context.cityId,
    weekStart: context.weekStart,
  });

  if (runId) {
    const run = await getCollectionRunOrNotFound({
      cityId: context.cityId,
      runId,
    });

    if (run.cinemaId !== input.cinemaId) {
      notFound();
    }

    sourceUrl = run.sourceUrl;
    extractionLayer = run.extractionLayer;
    templateVersion = run.templateVersion;
    forceAi = run.forceAi;
    proposedTemplate = run.proposedTemplate;

    if (run.status === 'SUCCEEDED' && run.draft?.films) {
      initialFilms = normalizeDraftFilms(run.draft.films).map((film) => ({
        ...film,
        posterPublicUrl: resolveCinemaPosterPublicUrl(film.posterKey),
      }));
      collectionRunId = run.id;
      collectionSummary = {
        filmsCount: run.filmsCount ?? initialFilms.length,
        sessionsCount:
          run.sessionsCount ??
          initialFilms.reduce((total, film) => total + film.sessions.length, 0),
        finishedAt: run.finishedAt,
      };
    }
  }

  const agenda = await getWeeklyAgenda({
    cityId: context.cityId,
    cinemaId: input.cinemaId,
    weekStart: context.weekStart,
  });

  if (initialFilms.length === 0 && agenda) {
    initialFilms = agenda.films.map((film) => ({
      ...film,
      posterPublicUrl: resolveCinemaPosterPublicUrl(film.posterKey),
    }));
  }

  const previousWeekStart = addWeeksToWeekStart(context.weekStart, -1);
  const previousWeekAgenda = await getWeeklyAgenda({
    cityId: context.cityId,
    cinemaId: input.cinemaId,
    weekStart: previousWeekStart,
  });
  const previousWeekFilmsCount = previousWeekAgenda?.films.length ?? null;
  const currentFilmsCount =
    collectionSummary?.filmsCount ?? initialFilms.length;
  const showDegradationWarning = shouldShowTemplateDegradationWarning(
    extractionLayer,
    currentFilmsCount,
    previousWeekFilmsCount,
  );

  return {
    cityId: context.cityId,
    cityLabel: context.cityLabel,
    invalidCityFallback: context.invalidCityFallback,
    cities: context.cities,
    weekStart: context.weekStart,
    cinemaId: input.cinemaId,
    cinemaName: cinema.name,
    agenda,
    initialFilms,
    collectionRunId,
    replaceConfirmed,
    sourceUrl,
    extractionLayer,
    templateVersion,
    forceAi,
    showDegradationWarning,
    previousWeekFilmsCount,
    quotaUsed: overview.quotaUsed,
    quotaLimit: overview.quotaLimit,
    collectionSummary,
    proposedTemplate,
  };
}

export async function approveProposedTemplate(input: {
  cityId: string;
  cinemaId: string;
  templateId: string;
}): Promise<ActionResult<{ templateVersion: number }>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ template: { version: number } }>(
      `${CINEMA_AGENDA_BASE}/cinemas/${input.cinemaId}/extraction-template/proposed/approve`,
      'POST',
      {
        cityId: input.cityId,
        templateId: input.templateId,
      },
    );

    if (!result.ok) {
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
    return { templateVersion: result.data.template.version };
  });
}

export async function rejectProposedTemplate(input: {
  cityId: string;
  cinemaId: string;
  templateId: string;
}): Promise<ActionResult<void>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<undefined>(
      `${CINEMA_AGENDA_BASE}/cinemas/${input.cinemaId}/extraction-template/proposed/reject`,
      'POST',
      {
        cityId: input.cityId,
        templateId: input.templateId,
      },
    );

    if (!result.ok) {
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
  });
}

export async function setAgendaStatus(
  input: SetAgendaStatusInput,
): Promise<ActionResult<WeeklyAgendaDto>> {
  return runAction(async () => {
    await assertFranchisee();

    const result = await apiMutateJson<{ agenda: WeeklyAgendaDto }>(
      `${CINEMA_AGENDA_BASE}/agendas/${input.agendaId}/status`,
      'PATCH',
      {
        cityId: input.cityId,
        cinemaId: input.cinemaId,
        status: input.status,
      },
    );

    if (!result.ok) {
      const reason = extractReason(result.payload);
      if (reason === CINEMA_NOT_FOUND_REASON) {
        throw new DomainActionError(
          mapCinemaAgendaReasonToMessage(CINEMA_NOT_FOUND_REASON),
          {
            reason: CINEMA_NOT_FOUND_REASON,
            statusCode: result.status,
          },
        );
      }
      if (reason === CINEMA_AGENDA_NOT_FOUND_REASON) {
        throw new DomainActionError(
          mapCinemaAgendaReasonToMessage(CINEMA_AGENDA_NOT_FOUND_REASON),
          {
            reason: CINEMA_AGENDA_NOT_FOUND_REASON,
            statusCode: result.status,
          },
        );
      }
      throwCinemaAgendaFailure(result.payload, result.status);
    }

    revalidatePath(AGENDA_CINEMA_PATH);
    return result.data.agenda;
  });
}
