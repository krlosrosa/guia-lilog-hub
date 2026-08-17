import { Test } from '@nestjs/testing';

import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AI_PROVIDER_UNAVAILABLE_REASON } from '~/core/ai/ai-provider.error';
import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';
import { PosterDownloaderService } from '~/modules/cinema-agenda/application/services/poster-downloader.service';
import {
  CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
  CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
  CINEMA_COLLECTION_NO_SESSIONS_REASON,
  CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
  CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaPosterCatalogService } from '~/modules/cinema-agenda/domain/cinema-poster-catalog.service';
import { CinemaProgrammingExtractorPort } from '~/modules/cinema-agenda/domain/cinema-programming-extractor.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { ProgrammingExtractionFailedError } from '~/modules/cinema-agenda/domain/extraction/programming-extraction.error';
import {
  PROGRAMMING_VALIDATION_NO_FILMS,
  PROGRAMMING_VALIDATION_NO_SESSIONS,
  PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
} from '~/modules/cinema-agenda/domain/extraction/programming-result-validator';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';

describe('RunCinemaCollectionUseCase', () => {
  const runId = 'run-1';
  const cinemaId = 'cinema-1';
  const cityId = 'city-1';
  const weekStart = '2026-08-10';
  const sourceUrl = 'https://cinema.example.com/programacao';

  const baseRun = {
    id: runId,
    cinemaId,
    cityId,
    weekStart,
    sourceUrl,
    status: 'PENDING' as const,
    failureReason: null,
    filmsCount: null,
    sessionsCount: null,
    extractionLayer: null,
    templateVersion: null,
    forceAi: false,
    payload: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let useCase: RunCinemaCollectionUseCase;
  let markFailed: ReturnType<typeof vi.fn>;
  let markSucceeded: ReturnType<typeof vi.fn>;
  let fetchDocument: ReturnType<typeof vi.fn>;
  let extract: ReturnType<typeof vi.fn>;
  let downloadPoster: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    markFailed = vi.fn(async () => ({ ...baseRun, status: 'FAILED' }));
    markSucceeded = vi.fn(async () => ({ ...baseRun, status: 'SUCCEEDED' }));
    fetchDocument = vi.fn(async () => ({
      ok: true,
      html: '<html><body>Programação</body></html>',
      finalUrl: sourceUrl,
    }));
    extract = vi.fn(async () => ({
      layer: 'LLM' as const,
      programming: {
        films: [
          {
            title: 'Filme A',
            synopsis: 'Sinopse',
            durationMinutes: 120,
            ageRating: '12',
            ticketUrl: 'https://tickets.example.com',
            posterUrl: 'https://poster.example.com/a.jpg',
            sessions: [
              {
                date: '2026-08-10',
                startTime: '19:00',
                room: 'Sala 1',
                format: '2D',
                priceFullCents: 2400,
                priceHalfCents: 1200,
              },
            ],
          },
        ],
      },
    }));
    downloadPoster = vi.fn(async () => 'cinemas/cinema-1/posters/poster.jpg');

    const moduleRef = await Test.createTestingModule({
      providers: [
        RunCinemaCollectionUseCase,
        CinemaPosterCatalogService,
        {
          provide: CollectionRunRepository,
          useValue: {
            findByIdForWorker: vi.fn(async () => baseRun),
            markRunning: vi.fn(async () => ({
              ...baseRun,
              status: 'RUNNING',
            })),
            markFailed,
            markSucceeded,
          },
        },
        {
          provide: SafeHtmlFetcherPort,
          useValue: { fetchDocument, fetchImage: vi.fn() },
        },
        {
          provide: CinemaProgrammingExtractorPort,
          useValue: { extract },
        },
        {
          provide: PosterDownloaderService,
          useValue: { downloadPoster },
        },
        {
          provide: ExtractionTemplateInductionService,
          useValue: { induce: vi.fn(() => null) },
        },
        {
          provide: ExtractionTemplateRepository,
          useValue: { createProposedVersion: vi.fn() },
        },
      ],
    }).compile();

    useCase = moduleRef.get(RunCinemaCollectionUseCase);
  });

  it('marks run as succeeded with draft payload and AI field sources', async () => {
    await useCase.execute({ runId });

    expect(extract).toHaveBeenCalledWith({
      html: '<html><body>Programação</body></html>',
      sourceUrl,
      weekStart,
      cinemaId,
      cityId,
      forceLlm: false,
      quotaPreDebited: false,
    });
    expect(markSucceeded).toHaveBeenCalledWith(
      runId,
      cinemaId,
      expect.objectContaining({
        films: [
          expect.objectContaining({
            title: 'Filme A',
            posterKey: 'cinemas/cinema-1/posters/poster.jpg',
            fieldSources: expect.objectContaining({
              title: 'AI',
              synopsis: 'AI',
              posterKey: 'AI',
              posterSourceUrl: 'AI',
            }),
            sessions: [
              expect.objectContaining({
                fieldSources: expect.objectContaining({
                  sessionDate: 'AI',
                  startTime: 'AI',
                }),
              }),
            ],
          }),
        ],
      }),
      { filmsCount: 1, sessionsCount: 1 },
      { extractionLayer: 'LLM', templateVersion: null },
    );
  });

  it('marks run failed when fetch is unreachable', async () => {
    fetchDocument.mockResolvedValueOnce({ ok: false, reason: 'TIMEOUT' });

    await useCase.execute({ runId });

    expect(markFailed).toHaveBeenCalledWith(
      runId,
      cinemaId,
      CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
    );
    expect(extract).not.toHaveBeenCalled();
  });

  it('marks run failed when no layer recognised any film', async () => {
    extract.mockRejectedValueOnce(
      new ProgrammingExtractionFailedError(PROGRAMMING_VALIDATION_NO_FILMS),
    );

    await useCase.execute({ runId });

    expect(markFailed).toHaveBeenCalledWith(
      runId,
      cinemaId,
      CINEMA_COLLECTION_NOT_A_PROGRAMMING_REASON,
    );
  });

  it.each([
    PROGRAMMING_VALIDATION_NO_SESSIONS,
    PROGRAMMING_VALIDATION_SESSION_OUT_OF_WEEK,
  ])('marks run failed with no-sessions reason for %s', async (reason) => {
    extract.mockRejectedValueOnce(new ProgrammingExtractionFailedError(reason));

    await useCase.execute({ runId });

    expect(markFailed).toHaveBeenCalledWith(
      runId,
      cinemaId,
      CINEMA_COLLECTION_NO_SESSIONS_REASON,
    );
  });

  it('marks run failed when AI provider is unavailable', async () => {
    extract.mockRejectedValueOnce(
      new AiProviderError('down', AI_PROVIDER_UNAVAILABLE_REASON),
    );

    await useCase.execute({ runId });

    expect(markFailed).toHaveBeenCalledWith(
      runId,
      cinemaId,
      CINEMA_COLLECTION_AI_UNAVAILABLE_REASON,
    );
  });

  it('succeeds without poster when poster download fails', async () => {
    downloadPoster.mockResolvedValueOnce(null);

    await useCase.execute({ runId });

    expect(markSucceeded).toHaveBeenCalledWith(
      runId,
      cinemaId,
      expect.objectContaining({
        films: [
          expect.objectContaining({
            posterKey: null,
            fieldSources: expect.not.objectContaining({
              posterKey: 'AI',
            }),
          }),
        ],
      }),
      { filmsCount: 1, sessionsCount: 1 },
      { extractionLayer: 'LLM', templateVersion: null },
    );
  });

  it('marks run failed on unexpected errors without leaving RUNNING', async () => {
    extract.mockRejectedValueOnce(new Error('boom'));

    await useCase.execute({ runId });

    expect(markFailed).toHaveBeenCalledWith(
      runId,
      cinemaId,
      CINEMA_COLLECTION_CONTENT_UNRECOGNIZED_REASON,
    );
  });
});
