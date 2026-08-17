import { Test } from '@nestjs/testing';

import { ListCinemasWeekOverviewUseCase } from '~/modules/cinema-agenda/application/list-cinemas-week-overview.use-case';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import {
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { WeeklyAgendaRepository } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('ListCinemasWeekOverviewUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';
  const weekStart = '2026-08-10';

  let useCase: ListCinemasWeekOverviewUseCase;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ListCinemasWeekOverviewUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: {
            listByCity: vi.fn(async () => [
              {
                id: 'cinema-1',
                cityId,
                establishmentId: null,
                name: 'Cine A',
                addressLine: null,
                programmingUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
              {
                id: 'cinema-2',
                cityId,
                establishmentId: null,
                name: 'Cine B',
                addressLine: null,
                programmingUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            ]),
          },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findByCinemaAndWeek: vi.fn(async (cinemaId: string) => {
              if (cinemaId === 'cinema-1') {
                return {
                  id: 'agenda-1',
                  cinemaId,
                  weekStart,
                  weekEnd: '2026-08-16',
                  status: 'DRAFT' as const,
                  films: [
                    {
                      id: 'film-1',
                      agendaId: 'agenda-1',
                      title: 'Filme',
                      synopsis: null,
                      durationMinutes: null,
                      ageRating: null,
                      ticketUrl: null,
                      posterKey: null,
                      posterSourceUrl: null,
                      sortOrder: 0,
                      fieldSources: {},
                      sessions: [
                        {
                          id: 'session-1',
                          filmId: 'film-1',
                          sessionDate: '2026-08-10',
                          startTime: '19:00:00',
                          room: null,
                          format: null,
                          priceFullCents: 2400,
                          priceHalfCents: null,
                          fieldSources: {},
                        },
                      ],
                    },
                  ],
                };
              }

              if (cinemaId === 'cinema-2') {
                return {
                  id: 'agenda-2',
                  cinemaId,
                  weekStart,
                  weekEnd: '2026-08-16',
                  status: 'FINALIZED' as const,
                  films: [],
                };
              }

              return null;
            }),
          },
        },
        {
          provide: CollectionRunRepository,
          useValue: {
            findLatestByCinema: vi.fn(async (cinemaId: string) =>
              cinemaId === 'cinema-1'
                ? {
                    id: 'run-1',
                    cinemaId,
                    weekStart,
                    sourceUrl: 'https://example.com',
                    status: 'SUCCEEDED' as const,
                    failureReason: null,
                    filmsCount: 1,
                    sessionsCount: 1,
                    extractionLayer: 'TEMPLATE',
                    templateVersion: 2,
                    forceAi: false,
                    payload: null,
                    startedAt: new Date(),
                    finishedAt: new Date(),
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  }
                : null,
            ),
          },
        },
        {
          provide: CinemaCollectionQuotaService,
          useValue: {
            getUsage: vi.fn(async () => ({ quotaUsed: 5, quotaLimit: 30 })),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListCinemasWeekOverviewUseCase);
  });

  it('lists cinemas with agenda status and quota', async () => {
    const result = await useCase.execute({ actor, cityId, weekStart });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.quotaUsed).toBe(5);
      expect(result.quotaLimit).toBe(30);
      expect(result.cinemas).toHaveLength(2);
      expect(result.cinemas[0]).toMatchObject({
        agendaStatus: 'DRAFT',
        filmsCount: 1,
        sessionsCount: 1,
        lastCollection: {
          runId: 'run-1',
          status: 'SUCCEEDED',
          extractionLayer: 'TEMPLATE',
          templateVersion: 2,
        },
      });
      expect(result.cinemas[1]).toMatchObject({
        agendaStatus: 'FINALIZED',
        filmsCount: 0,
        sessionsCount: 0,
        lastCollection: null,
      });
    }
  });

  it('returns NONE when cinema has no agenda', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ListCinemasWeekOverviewUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: {
            listByCity: vi.fn(async () => [
              {
                id: 'cinema-3',
                cityId,
                establishmentId: null,
                name: 'Cine C',
                addressLine: null,
                programmingUrl: null,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            ]),
          },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: { findByCinemaAndWeek: vi.fn(async () => null) },
        },
        {
          provide: CollectionRunRepository,
          useValue: { findLatestByCinema: vi.fn(async () => null) },
        },
        {
          provide: CinemaCollectionQuotaService,
          useValue: {
            getUsage: vi.fn(async () => ({ quotaUsed: 0, quotaLimit: 30 })),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(ListCinemasWeekOverviewUseCase);
    const result = await isolated.execute({ actor, cityId, weekStart });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.cinemas[0].agendaStatus).toBe('NONE');
    }
  });

  it('rejects invalid week start', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      weekStart: '2026-08-11',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_WEEK_INVALID_REASON,
    });
  });

  it('rejects when city scope is forbidden', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ListCinemasWeekOverviewUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => false) },
        },
        { provide: CinemaRepository, useValue: {} },
        { provide: WeeklyAgendaRepository, useValue: {} },
        { provide: CollectionRunRepository, useValue: {} },
        { provide: CinemaCollectionQuotaService, useValue: {} },
      ],
    }).compile();

    const isolated = moduleRef.get(ListCinemasWeekOverviewUseCase);
    const result = await isolated.execute({ actor, cityId, weekStart });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });
});
