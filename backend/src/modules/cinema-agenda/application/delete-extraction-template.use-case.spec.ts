import { Test } from '@nestjs/testing';

import { DeleteExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/delete-extraction-template.use-case';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('DeleteExtractionTemplateUseCase', () => {
  const actor = { userId: 'admin-1', role: 'SUPER_ADMIN' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';

  let useCase: DeleteExtractionTemplateUseCase;
  let rejectActive: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    rejectActive = vi.fn(async () => undefined);

    const moduleRef = await Test.createTestingModule({
      providers: [
        DeleteExtractionTemplateUseCase,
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
            })),
          },
        },
        {
          provide: ExtractionTemplateRepository,
          useValue: { rejectActive },
        },
      ],
    }).compile();

    useCase = moduleRef.get(DeleteExtractionTemplateUseCase);
  });

  it('rejects active template for scoped cinema', async () => {
    const result = await useCase.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({ success: true });
    expect(rejectActive).toHaveBeenCalledWith(cinemaId);
  });

  it('returns forbidden when city scope is denied', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DeleteExtractionTemplateUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => false) },
        },
        {
          provide: CinemaRepository,
          useValue: { findById: vi.fn() },
        },
        {
          provide: ExtractionTemplateRepository,
          useValue: { rejectActive },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(DeleteExtractionTemplateUseCase);
    const result = await isolated.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });

  it('returns not found when cinema is missing', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DeleteExtractionTemplateUseCase,
        {
          provide: CityScopePort,
          useValue: { canAccessCity: vi.fn(async () => true) },
        },
        {
          provide: CinemaRepository,
          useValue: { findById: vi.fn(async () => null) },
        },
        {
          provide: ExtractionTemplateRepository,
          useValue: { rejectActive },
        },
      ],
    }).compile();

    const isolated = moduleRef.get(DeleteExtractionTemplateUseCase);
    const result = await isolated.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_NOT_FOUND_REASON,
    });
  });
});
