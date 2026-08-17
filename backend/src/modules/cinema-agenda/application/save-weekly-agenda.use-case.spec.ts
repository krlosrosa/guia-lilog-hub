import { Test } from '@nestjs/testing';

import { SaveWeeklyAgendaUseCase } from '~/modules/cinema-agenda/application/save-weekly-agenda.use-case';
import {
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
  CINEMA_SESSION_OUT_OF_WEEK_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import {
  diffFilmFieldSources,
  diffSessionFieldSources,
} from '~/modules/cinema-agenda/domain/field-source-diff.service';
import { WeeklyAgendaRepository } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('field-source-diff.service', () => {
  const draftFilm = {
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
  };

  it('marks unchanged fields as AI and edited price as HUMAN', () => {
    const filmSources = diffFilmFieldSources(
      {
        title: 'Filme A',
        synopsis: 'Sinopse',
        durationMinutes: 120,
        ageRating: '12',
        ticketUrl: 'https://tickets.example.com',
        posterSourceUrl: 'https://poster.example.com/a.jpg',
        sessions: [],
      },
      draftFilm,
      false,
    );

    expect(filmSources).toEqual({
      title: 'AI',
      synopsis: 'AI',
      durationMinutes: 'AI',
      ageRating: 'AI',
      ticketUrl: 'AI',
      posterSourceUrl: 'AI',
    });

    const sessionSources = diffSessionFieldSources(
      {
        sessionDate: '2026-08-10',
        startTime: '19:00',
        room: 'Sala 1',
        format: '2D',
        priceFullCents: 2600,
        priceHalfCents: 1200,
      },
      draftFilm.sessions[0],
      false,
    );

    expect(sessionSources.priceFullCents).toBe('HUMAN');
    expect(sessionSources.startTime).toBe('AI');
  });

  it('treats trimmed values as equal', () => {
    const sources = diffFilmFieldSources(
      {
        title: ' Filme A ',
        synopsis: 'Sinopse',
        sessions: [],
      },
      draftFilm,
      false,
    );

    expect(sources.title).toBe('AI');
  });

  it('marks manual creation as HUMAN', () => {
    const sources = diffFilmFieldSources(
      {
        title: 'Filme Manual',
        synopsis: null,
        sessions: [],
      },
      undefined,
      true,
    );

    expect(sources).toEqual({ title: 'HUMAN' });
  });
});

describe('SaveWeeklyAgendaUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';
  const weekStart = '2026-08-10';

  let useCase: SaveWeeklyAgendaUseCase;
  let replaceWeekContent: ReturnType<typeof vi.fn>;
  let createForWeek: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    replaceWeekContent = vi.fn(async (_agendaId, _cinemaId, _cityId, films) => ({
      id: 'agenda-1',
      cinemaId,
      weekStart,
      weekEnd: '2026-08-16',
      status: 'DRAFT' as const,
      films: films.map((film, index) => ({
        id: `film-${index}`,
        agendaId: 'agenda-1',
        title: film.title,
        synopsis: film.synopsis ?? null,
        durationMinutes: film.durationMinutes ?? null,
        ageRating: film.ageRating ?? null,
        ticketUrl: film.ticketUrl ?? null,
        posterKey: film.posterKey ?? null,
        posterSourceUrl: film.posterSourceUrl ?? null,
        sortOrder: film.sortOrder,
        fieldSources: film.fieldSources,
        sessions: film.sessions.map((session, sessionIndex) => ({
          id: `session-${sessionIndex}`,
          filmId: `film-${index}`,
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          room: session.room ?? null,
          format: session.format ?? null,
          priceFullCents: session.priceFullCents ?? null,
          priceHalfCents: session.priceHalfCents ?? null,
          fieldSources: session.fieldSources,
        })),
      })),
    }));
    createForWeek = vi.fn(async () => ({
      id: 'agenda-1',
      cinemaId,
      weekStart,
      weekEnd: '2026-08-16',
      status: 'DRAFT' as const,
      films: [],
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        SaveWeeklyAgendaUseCase,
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
              name: 'Cine',
              addressLine: null,
              programmingUrl: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findByCinemaAndWeek: vi.fn(async () => null),
            createForWeek,
            replaceWeekContent,
            updateStatus: vi.fn(),
          },
        },
        {
          provide: CollectionRunRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: 'run-1',
              cinemaId,
              weekStart,
              sourceUrl: 'https://example.com',
              status: 'SUCCEEDED' as const,
              failureReason: null,
              filmsCount: 1,
              sessionsCount: 1,
              payload: {
                films: [
                  {
                    title: 'Filme A',
                    synopsis: 'Sinopse',
                    durationMinutes: 120,
                    ageRating: '12',
                    ticketUrl: 'https://tickets.example.com',
                    posterUrl: null,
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
              startedAt: new Date(),
              finishedAt: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SaveWeeklyAgendaUseCase);
  });

  it('creates agenda and saves week with AI field sources from draft', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      collectionRunId: 'run-1',
      films: [
        {
          title: 'Filme A',
          synopsis: 'Sinopse',
          durationMinutes: 120,
          ageRating: '12',
          ticketUrl: 'https://tickets.example.com',
          sessions: [
            {
              sessionDate: '2026-08-10',
              startTime: '19:00',
              room: 'Sala 1',
              format: '2D',
              priceFullCents: 2400,
              priceHalfCents: 1200,
            },
          ],
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(createForWeek).toHaveBeenCalledOnce();
    expect(replaceWeekContent).toHaveBeenCalledOnce();
    if (result.success) {
      expect(result.agenda.films[0].fieldSources.title).toBe('AI');
    }
  });

  it('rejects session outside week window', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      films: [
        {
          title: 'Filme A',
          sessions: [
            {
              sessionDate: '2026-08-17',
              startTime: '19:00',
            },
          ],
        },
      ],
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_SESSION_OUT_OF_WEEK_REASON,
    });
  });

  it('blocks recoleta without replaceConfirmed when human edits exist', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        SaveWeeklyAgendaUseCase,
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
              name: 'Cine',
              addressLine: null,
              programmingUrl: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findByCinemaAndWeek: vi.fn(async () => ({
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
                  fieldSources: { title: 'HUMAN' },
                  sessions: [],
                },
              ],
            })),
            createForWeek: vi.fn(),
            replaceWeekContent: vi.fn(),
            updateStatus: vi.fn(),
          },
        },
        {
          provide: CollectionRunRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: 'run-1',
              cinemaId,
              weekStart,
              sourceUrl: 'https://example.com',
              status: 'SUCCEEDED' as const,
              failureReason: null,
              filmsCount: 1,
              sessionsCount: 1,
              payload: { films: [] },
              startedAt: new Date(),
              finishedAt: new Date(),
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(SaveWeeklyAgendaUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      collectionRunId: 'run-1',
      films: [{ title: 'Novo filme', sessions: [] }],
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
    });
  });

  it('rejects unknown collection run', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        SaveWeeklyAgendaUseCase,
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
              name: 'Cine',
              addressLine: null,
              programmingUrl: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findByCinemaAndWeek: vi.fn(async () => null),
            createForWeek: vi.fn(),
            replaceWeekContent: vi.fn(),
            updateStatus: vi.fn(),
          },
        },
        {
          provide: CollectionRunRepository,
          useValue: { findById: vi.fn(async () => null) },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(SaveWeeklyAgendaUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      weekStart,
      collectionRunId: 'missing-run',
      films: [{ title: 'Filme', sessions: [] }],
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
    });
  });
});
