import { Injectable, Logger } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import {
  expandProgrammingFetchTargets,
  mergeProgrammingHtmlParts,
} from '~/modules/cinema-agenda/application/helpers/programming-fetch-targets';
import { PosterDownloaderService } from '~/modules/cinema-agenda/application/services/poster-downloader.service';
import {
  CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
  CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
  CINEMA_COLLECTION_NO_SESSIONS_REASON,
  CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
  type CinemaCollectionRunFailureReason,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import type { ExtractedFilm } from '~/modules/cinema-agenda/domain/cinema-extraction.schema';
import { CINEMA_FETCH_URL_UNREACHABLE_REASON } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { CinemaPosterCatalogService } from '~/modules/cinema-agenda/domain/cinema-poster-catalog.service';
import { CinemaProgrammingExtractorPort } from '~/modules/cinema-agenda/domain/cinema-programming-extractor.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import {
  CollectionQuotaExceededDuringRunError,
  ProgrammingExtractionFailedError,
} from '~/modules/cinema-agenda/domain/extraction/programming-extraction.error';
import {
  PROGRAMMING_VALIDATION_NO_FILMS,
  PROGRAMMING_VALIDATION_NO_SESSIONS,
  PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
  type ProgrammingValidationReason,
} from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import type { FieldSourcesMap } from '~/modules/cinema-agenda/domain/field-source';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import type { FetchDocumentResult } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';

export type RunCinemaCollectionInput = {
  runId: string;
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

type DraftSessionPayload = ExtractedFilm['sessions'][number] & {
  fieldSources: FieldSourcesMap;
};

type DraftFilmPayload = Omit<ExtractedFilm, 'sessions'> & {
  posterKey: string | null;
  fieldSources: FieldSourcesMap;
  sessions: DraftSessionPayload[];
};

function buildAiFieldSources(
  values: Record<string, unknown>,
  keys: readonly string[],
): FieldSourcesMap {
  const fieldSources: FieldSourcesMap = {};

  for (const key of keys) {
    const value = values[key];
    if (value === null || value === undefined) {
      continue;
    }

    if (typeof value === 'string' && value.trim().length === 0) {
      continue;
    }

    fieldSources[key] = 'AI';
  }

  return fieldSources;
}

function reasonFromValidation(
  reason: ProgrammingValidationReason,
): CinemaCollectionRunFailureReason {
  if (reason === PROGRAMMING_VALIDATION_NO_FILMS) {
    return CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON;
  }

  if (
    reason === PROGRAMMING_VALIDATION_NO_SESSIONS ||
    reason === PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK
  ) {
    return CINEMA_COLLECTION_NO_SESSIONS_REASON;
  }

  return CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON;
}

@Injectable()
export class RunCinemaCollectionUseCase extends AbstractUseCase<
  RunCinemaCollectionInput,
  void
> {
  private readonly logger = new Logger(RunCinemaCollectionUseCase.name);

  constructor(
    private readonly collectionRunRepository: CollectionRunRepository,
    private readonly fetcher: SafeHtmlFetcherPort,
    private readonly posterCatalog: CinemaPosterCatalogService,
    private readonly extractor: CinemaProgrammingExtractorPort,
    private readonly posterDownloader: PosterDownloaderService,
    private readonly inductionService: ExtractionTemplateInductionService,
    private readonly templateRepository: ExtractionTemplateRepository,
  ) {
    super();
  }

  async execute(input: RunCinemaCollectionInput): Promise<void> {
    const run = await this.collectionRunRepository.findByIdForWorker(
      input.runId,
    );

    if (!run || run.status !== 'PENDING') {
      return;
    }

    const marked = await this.collectionRunRepository.markRunning(
      input.runId,
      run.cinemaId,
    );

    if (!marked) {
      return;
    }

    try {
      await this.runPipeline({ ...marked, cityId: run.cityId });
    } catch (error) {
      this.logger.error(
        `Unexpected collection failure for run ${input.runId}`,
        error instanceof Error ? error.stack : undefined,
      );

      await this.markFailed(
        input.runId,
        run.cinemaId,
        CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
      );
    }
  }

  private async runPipeline(
    run: NonNullable<
      Awaited<ReturnType<CollectionRunRepository['findByIdForWorker']>>
    >,
  ): Promise<void> {
    const fetchResult = await this.fetchProgrammingHtml(run.sourceUrl, run.weekStart);
    if (!fetchResult.ok) {
      this.logger.warn(
        `Collection fetch failed for run ${run.id} url=${run.sourceUrl} reason=${fetchResult.reason}`,
      );
      await this.markFailed(
        run.id,
        run.cinemaId,
        CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
      );
      return;
    }

    let extraction;
    try {
      extraction = await this.extractor.extract({
        html: fetchResult.html,
        sourceUrl: fetchResult.finalUrl,
        weekStart: run.weekStart,
        cinemaId: run.cinemaId,
        cityId: run.cityId,
        forceLlm: run.forceAi,
        quotaPreDebited: run.forceAi,
      });
    } catch (error) {
      const reason = this.mapExtractionError(error);
      if (!reason) {
        throw error;
      }

      await this.markFailed(run.id, run.cinemaId, reason);
      return;
    }

    this.logger.log(
      `Collection run ${run.id} resolved by extraction layer ${extraction.layer}`,
    );

    if (extraction.layer === 'LLM') {
      await this.tryInduceTemplate(run, fetchResult.html, extraction.programming);
    }

    const posterCatalog = this.posterCatalog.extractFromHtml(
      fetchResult.html,
      run.sourceUrl,
    );

    const films = extraction.programming.films;
    const sessionsCount = films.reduce(
      (total, film) => total + film.sessions.length,
      0,
    );

    const draftFilms = await this.buildDraftFilms(
      films,
      run.cinemaId,
      posterCatalog,
    );

    await this.collectionRunRepository.markSucceeded(
      run.id,
      run.cinemaId,
      { films: draftFilms },
      {
        filmsCount: draftFilms.length,
        sessionsCount,
      },
      {
        extractionLayer: extraction.layer,
        templateVersion: extraction.templateVersion ?? null,
      },
    );
  }

  private mapExtractionError(
    error: unknown,
  ): CinemaCollectionRunFailureReason | null {
    if (error instanceof CollectionQuotaExceededDuringRunError) {
      return CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON;
    }

    if (error instanceof AiProviderError) {
      return CINEMA_COLLECTION_AI_UNAVAILABLE_REASON;
    }

    if (error instanceof ProgrammingExtractionFailedError) {
      return reasonFromValidation(error.reason);
    }

    return null;
  }

  private async tryInduceTemplate(
    run: NonNullable<
      Awaited<ReturnType<CollectionRunRepository['findByIdForWorker']>>
    >,
    html: string,
    programming: { films: ExtractedFilm[] },
  ): Promise<void> {
    try {
      const induced = this.inductionService.induce({
        html,
        sourceUrl: run.sourceUrl,
        weekStart: run.weekStart,
        programming,
      });

      if (!induced) {
        return;
      }

      const host = new URL(run.sourceUrl).host;
      await this.templateRepository.createProposedVersion({
        cinemaId: run.cinemaId,
        host,
        definition: induced.definition,
        inducedFromRunId: run.id,
        selfCheckScore: induced.selfCheckScore,
        proposedFilmsCount: induced.filmsCount,
        proposedSessionsCount: induced.sessionsCount,
      });
    } catch (error) {
      this.logger.warn(
        `Template induction failed for run ${run.id}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  private async buildDraftFilms(
    films: ExtractedFilm[],
    cinemaId: string,
    posterCatalog: Map<string, string>,
  ): Promise<DraftFilmPayload[]> {
    const draftFilms: DraftFilmPayload[] = [];

    for (const film of films) {
      const posterUrl =
        film.posterUrl ??
        this.posterCatalog.resolvePosterUrlForTitle(posterCatalog, film.title);

      const posterKey = posterUrl
        ? await this.posterDownloader.downloadPoster(posterUrl, cinemaId)
        : null;

      const filmValues: Record<string, unknown> = {
        title: film.title,
        synopsis: film.synopsis,
        durationMinutes: film.durationMinutes,
        ageRating: film.ageRating,
        ticketUrl: film.ticketUrl,
        posterKey,
        posterSourceUrl: posterUrl,
      };

      const sessions: DraftSessionPayload[] = film.sessions.map((session) => {
        const sessionValues: Record<string, unknown> = {
          sessionDate: session.date,
          startTime: session.startTime,
          room: session.room,
          format: session.format,
          priceFullCents: session.priceFullCents,
          priceHalfCents: session.priceHalfCents,
        };

        return {
          ...session,
          fieldSources: buildAiFieldSources(sessionValues, SESSION_FIELD_KEYS),
        };
      });

      draftFilms.push({
        title: film.title,
        synopsis: film.synopsis,
        durationMinutes: film.durationMinutes,
        ageRating: film.ageRating,
        ticketUrl: film.ticketUrl,
        posterUrl,
        posterKey,
        fieldSources: buildAiFieldSources(filmValues, FILM_FIELD_KEYS),
        sessions,
      });
    }

    return draftFilms;
  }

  private async fetchProgrammingHtml(
    sourceUrl: string,
    weekStart: string,
  ): Promise<FetchDocumentResult> {
    const targets = expandProgrammingFetchTargets(sourceUrl, weekStart);
    const parts: Array<{ sessionDate: string | null; html: string }> = [];
    let finalUrl = sourceUrl;

    for (const target of targets) {
      const result = await this.fetcher.fetchDocument(target.url);
      if (!result.ok) {
        if (parts.length === 0) {
          return result;
        }

        this.logger.warn(
          `Skipping day fetch for ${target.url}: ${result.reason}`,
        );
        continue;
      }

      finalUrl = result.finalUrl;
      parts.push({ sessionDate: target.sessionDate, html: result.html });
    }

    if (parts.length === 0) {
      return { ok: false, reason: CINEMA_FETCH_URL_UNREACHABLE_REASON };
    }

    return {
      ok: true,
      html: mergeProgrammingHtmlParts(parts),
      finalUrl,
    };
  }

  private async markFailed(
    runId: string,
    cinemaId: string,
    reason: CinemaCollectionRunFailureReason,
  ): Promise<void> {
    await this.collectionRunRepository.markFailed(runId, cinemaId, reason);
  }
}
