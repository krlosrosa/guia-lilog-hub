import { Test } from '@nestjs/testing';

import { GetExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/get-extraction-template.use-case';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';

describe('GetExtractionTemplateUseCase', () => {
  const actor = { userId: 'admin-1', role: 'SUPER_ADMIN' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';

  let useCase: GetExtractionTemplateUseCase;
  let templateRepository: {
    findActiveByCinemaIdForCity: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    templateRepository = {
      findActiveByCinemaIdForCity: vi.fn(async () => ({
        id: 'template-1',
        cinemaId,
        host: 'cinema.example.com',
        version: 1,
        status: 'ACTIVE',
        definition: { version: 1, films: [] },
        inducedFromRunId: 'run-1',
        selfCheckScore: 0.95,
        successCount: 1,
        failureCount: 0,
        lastUsedAt: null,
        proposedAt: null,
        approvedAt: null,
        approvedByUserId: null,
        rejectedAt: null,
        rejectedByUserId: null,
        proposedFilmsCount: null,
        proposedSessionsCount: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetExtractionTemplateUseCase,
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
          useValue: templateRepository,
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetExtractionTemplateUseCase);
  });

  it('returns active template for scoped cinema', async () => {
    const result = await useCase.execute({ actor, cityId, cinemaId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.template?.version).toBe(1);
    }
  });

  it('returns forbidden when city scope is denied', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        GetExtractionTemplateUseCase,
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
          useValue: templateRepository,
        },
      ],
    }).compile();

    const isolated = moduleRef.get(GetExtractionTemplateUseCase);
    const result = await isolated.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });

  it('returns not found when cinema is missing', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        GetExtractionTemplateUseCase,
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
          useValue: templateRepository,
        },
      ],
    }).compile();

    const isolated = moduleRef.get(GetExtractionTemplateUseCase);
    const result = await isolated.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_NOT_FOUND_REASON,
    });
  });
});
