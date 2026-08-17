import { Test } from '@nestjs/testing';

import { SetAgendaStatusUseCase } from '~/modules/cinema-agenda/application/set-agenda-status.use-case';
import {
  CINEMA_AGENDA_EMPTY_REASON,
  CINEMA_AGENDA_NOT_FOUND_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { WeeklyAgendaRepository } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('SetAgendaStatusUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';
  const agendaId = 'agenda-1';

  let useCase: SetAgendaStatusUseCase;
  let updateStatus: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    updateStatus = vi.fn(async () => ({
      id: agendaId,
      cinemaId,
      weekStart: '2026-08-10',
      weekEnd: '2026-08-16',
      status: 'FINALIZED' as const,
      films: [
        {
          id: 'film-1',
          agendaId,
          title: 'Filme',
          synopsis: null,
          durationMinutes: null,
          ageRating: null,
          ticketUrl: null,
          posterKey: null,
          posterSourceUrl: null,
          sortOrder: 0,
          fieldSources: {},
          sessions: [],
        },
      ],
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        SetAgendaStatusUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: agendaId,
              cinemaId,
              weekStart: '2026-08-10',
              weekEnd: '2026-08-16',
              status: 'DRAFT' as const,
              films: [
                {
                  id: 'film-1',
                  agendaId,
                  title: 'Filme',
                  synopsis: null,
                  durationMinutes: null,
                  ageRating: null,
                  ticketUrl: null,
                  posterKey: null,
                  posterSourceUrl: null,
                  sortOrder: 0,
                  fieldSources: {},
                  sessions: [],
                },
              ],
            })),
            updateStatus,
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(SetAgendaStatusUseCase);
  });

  it('finalizes agenda with films', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      cinemaId,
      agendaId,
      status: 'FINALIZED',
    });

    expect(result.success).toBe(true);
    expect(updateStatus).toHaveBeenCalledWith(
      agendaId,
      cinemaId,
      cityId,
      'FINALIZED',
    );
  });

  it('rejects finalizing empty agenda', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        SetAgendaStatusUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findById: vi.fn(async () => ({
              id: agendaId,
              cinemaId,
              weekStart: '2026-08-10',
              weekEnd: '2026-08-16',
              status: 'DRAFT' as const,
              films: [],
            })),
            updateStatus: vi.fn(),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(SetAgendaStatusUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      agendaId,
      status: 'FINALIZED',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_EMPTY_REASON,
    });
  });

  it('returns not found for missing agenda', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        SetAgendaStatusUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: WeeklyAgendaRepository,
          useValue: {
            findById: vi.fn(async () => null),
            updateStatus: vi.fn(),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(SetAgendaStatusUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      agendaId,
      status: 'DRAFT',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_NOT_FOUND_REASON,
    });
  });

  it('rejects when city scope is forbidden', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        SetAgendaStatusUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => false) },
        },
        { provide: WeeklyAgendaRepository, useValue: {} },
      ],
    }).compile();

    const isolated = moduleRef.get(SetAgendaStatusUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      agendaId,
      status: 'DRAFT',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });
});
