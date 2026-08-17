import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { RegisterCinemaUseCase } from '~/modules/cinema-agenda/application/register-cinema.use-case';
import {
  CINEMA_ALREADY_EXISTS_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
  CINEMA_PROGRAMMING_URL_INVALID_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';

const ADOROCINEMA_URL =
  'https://www.adorocinema.com/programacao/cinema-F0889/';

describe('RegisterCinemaUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';

  let useCase: RegisterCinemaUseCase;
  let create: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    create = vi.fn(async (input: { programmingUrl?: string | null }) => ({
      id: 'cinema-1',
      cityId,
      establishmentId: null,
      name: 'Cine Avulso',
      addressLine: 'Rua A, 1',
      programmingUrl: input.programmingUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        RegisterCinemaUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: { create },
        },
        {
          provide: EstablishmentsFacade,
          useValue: {
            findRegistrationContextById: vi.fn(),
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(RegisterCinemaUseCase);
  });

  it('registers standalone cinema', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      name: 'Cine Avulso',
      addressLine: 'Rua A, 1',
      programmingUrl: ADOROCINEMA_URL,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.cinema.name).toBe('Cine Avulso');
      expect(result.cinema.establishmentId).toBeNull();
      expect(result.cinema.programmingUrl).toBe(ADOROCINEMA_URL);
    }
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ programmingUrl: ADOROCINEMA_URL }),
    );
  });

  it('registers cinema linked to establishment in same city', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        RegisterCinemaUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: {
            create: vi.fn(async () => ({
              id: 'cinema-2',
              cityId,
              establishmentId: 'est-1',
              name: 'Estabelecimento Cinema',
              addressLine: null,
              programmingUrl: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })),
          },
        },
        {
          provide: EstablishmentsFacade,
          useValue: {
            findRegistrationContextById: vi.fn(async () => ({
              establishmentId: 'est-1',
              name: 'Estabelecimento Cinema',
              cityId,
            })),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(RegisterCinemaUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      establishmentId: 'est-1',
      programmingUrl: ADOROCINEMA_URL,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.cinema.name).toBe('Estabelecimento Cinema');
      expect(result.cinema.establishmentId).toBe('est-1');
    }
  });

  it('rejects establishment from another city', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        RegisterCinemaUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        { provide: CinemaRepository, useValue: { create: vi.fn() } },
        {
          provide: EstablishmentsFacade,
          useValue: {
            findRegistrationContextById: vi.fn(async () => ({
              establishmentId: 'est-1',
              name: 'Outro',
              cityId: 'city-2',
            })),
          },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(RegisterCinemaUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      establishmentId: 'est-1',
      programmingUrl: ADOROCINEMA_URL,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_ESTABLISHMENT_NOT_IN_CITY_REASON,
    });
  });

  it('rejects non-AdoroCinema programming URL', async () => {
    const result = await useCase.execute({
      actor,
      cityId,
      name: 'Cine Avulso',
      programmingUrl: 'https://cinema.example.com/programacao',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_PROGRAMMING_URL_INVALID_REASON,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects duplicate cinema name', async () => {
    create.mockRejectedValue(
      new ConflictException({
        message: 'Resource already exists',
        reason: 'RESOURCE_ALREADY_EXISTS',
      }),
    );

    const result = await useCase.execute({
      actor,
      cityId,
      name: 'Cine Avulso',
      programmingUrl: ADOROCINEMA_URL,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_ALREADY_EXISTS_REASON,
    });
  });

  it('rejects when city scope is forbidden', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        RegisterCinemaUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => false) },
        },
        { provide: CinemaRepository, useValue: {} },
        { provide: EstablishmentsFacade, useValue: {} },
      ],
    }).compile();

    const isolated = moduleRef.get(RegisterCinemaUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      name: 'Cine Avulso',
      programmingUrl: ADOROCINEMA_URL,
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });
});
