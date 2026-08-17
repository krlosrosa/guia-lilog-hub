import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import { CinemaCollectionJobEnqueuer } from '~/core/queue/cinema-collection-job.enqueuer';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import { StartCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/start-cinema-collection.use-case';
import {
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CollectionQuotaRepository } from '~/modules/cinema-agenda/domain/collection-quota-repository.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('StartCinemaCollectionUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';
  const weekStart = '2026-08-10';
  const sourceUrl = 'https://cinema.example.com/programacao';
  const savedProgrammingUrl =
    'https://www.adorocinema.com/programacao/cinema-F0889/';

  let useCase: StartCinemaCollectionUseCase;
  let enqueue: ReturnType<typeof vi.fn>;
  let createRun: ReturnType<typeof vi.fn>;
  let findById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    enqueue = vi.fn();
    findById = vi.fn(async () => ({
      id: cinemaId,
      cityId,
      establishmentId: null,
      name: 'Cine Test',
      addressLine: null,
      programmingUrl: savedProgrammingUrl,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    createRun = vi.fn(async (input: { sourceUrl: string }) => ({
      id: 'run-1',
      cinemaId,
      weekStart,
      sourceUrl: input.sourceUrl,
      status: 'PENDING' as const,
      failureReason: null,
      filmsCount: null,
      sessionsCount: null,
      payload: null,
      startedAt: null,
      finishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        StartCinemaCollectionUseCase,
        {
          provide: CityScopePort,
          useValue: {
            canAccessCity: vi.fn(async () => true),
          },
        },
        {
          provide: CinemaRepository,
          useValue: {
            findById,
          },
        },
        {
          provide: CollectionRunRepository,
          useValue: {
            create: createRun,
          },
        },
        {
          provide: CinemaCollectionQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: true,
              currentCount: 1,
            })),
          },
        },
        {
          provide: CinemaCollectionJobEnqueuer,
          useValue: { enqueue },
        },
      ],
    }).compile();

    useCase = moduleRef.get(StartCinemaCollectionUseCase);
  });

  it('starts collection and enqueues job', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl,
    });

    expect(result).toEqual({
      success: true,
      runId: 'run-1',
      status: 'PENDING',
    });
    expect(enqueue).toHaveBeenCalledWith({ runId: 'run-1' });
  });

  it('uses saved programming URL when sourceUrl is omitted', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
    });

    expect(result.success).toBe(true);
    expect(createRun).toHaveBeenCalledWith(
      expect.objectContaining({ sourceUrl: savedProgrammingUrl }),
    );
  });

  it('prefers explicit sourceUrl override over saved programming URL', async () => {
    await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl,
    });

    expect(createRun).toHaveBeenCalledWith(
      expect.objectContaining({ sourceUrl }),
    );
  });

  it('rejects when no saved URL and sourceUrl is omitted', async () => {
    findById.mockResolvedValueOnce({
      id: cinemaId,
      cityId,
      establishmentId: null,
      name: 'Cine Test',
      addressLine: null,
      programmingUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_COLLECTION_URL_INVALID_REASON,
    });
  });

  it('rejects when city scope is forbidden', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartCinemaCollectionUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => false) },
        },
        { provide: CinemaRepository, useValue: {} },
        { provide: CollectionRunRepository, useValue: {} },
        {
          provide: CinemaCollectionQuotaService,
          useValue: { checkAndIncrement: vi.fn() },
        },
        { provide: CinemaCollectionJobEnqueuer, useValue: { enqueue: vi.fn() } },
      ],
    }).compile();

    const isolated = moduleRef.get(StartCinemaCollectionUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });

  it('rejects invalid week start', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart: '2026-08-11',
      sourceUrl,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_WEEK_INVALID_REASON,
    });
  });

  it('rejects invalid collection url', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl: 'ftp://cinema.example.com',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_COLLECTION_URL_INVALID_REASON,
    });
  });

  it('rejects when cinema is not found', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartCinemaCollectionUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: { findById: vi.fn(async () => null) },
        },
        { provide: CollectionRunRepository, useValue: {} },
        {
          provide: CinemaCollectionQuotaService,
          useValue: { checkAndIncrement: vi.fn() },
        },
        { provide: CinemaCollectionJobEnqueuer, useValue: { enqueue: vi.fn() } },
      ],
    }).compile();

    const isolated = moduleRef.get(StartCinemaCollectionUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_NOT_FOUND_REASON,
    });
  });

  it('rejects when quota is exceeded', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        StartCinemaCollectionUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: cinemaId,
              cityId,
              establishmentId: null,
              name: 'Cine Test',
              addressLine: null,
              programmingUrl: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
        { provide: CollectionRunRepository, useValue: {} },
        {
          provide: CinemaCollectionQuotaService,
          useValue: {
            checkAndIncrement: vi.fn(async () => ({
              allowed: false,
              reason: CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
            })),
          },
        },
        { provide: CinemaCollectionJobEnqueuer, useValue: { enqueue: vi.fn() } },
      ],
    }).compile();

    const isolated = moduleRef.get(StartCinemaCollectionUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      sourceUrl,
      forceAi: true,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
    });
  });
});

describe('CinemaCollectionQuotaService', () => {
  it('blocks increment when limit exceeded', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CinemaCollectionQuotaService,
        {
          provide: CollectionQuotaRepository,
          useValue: {
            getCurrentCount: vi.fn(async () => 30),
            increment: vi.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, defaultValue: number) => defaultValue),
          },
        },
      ],
    }).compile();

    const service = moduleRef.get(CinemaCollectionQuotaService);
    const result = await service.checkAndIncrement('city-1');

    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.reason).toBe(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON);
    }
  });

  it('returns current usage for city', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        CinemaCollectionQuotaService,
        {
          provide: CollectionQuotaRepository,
          useValue: {
            getCurrentCount: vi.fn(async () => 12),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((_key: string, defaultValue: number) => defaultValue),
          },
        },
      ],
    }).compile();

    const service = moduleRef.get(CinemaCollectionQuotaService);
    const usage = await service.getUsage('city-1');

    expect(usage).toEqual({ quotaUsed: 12, quotaLimit: 30 });
  });
});
