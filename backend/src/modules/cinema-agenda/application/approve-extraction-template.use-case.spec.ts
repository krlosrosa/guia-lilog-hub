import { Test } from '@nestjs/testing';

import { ApproveExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/approve-extraction-template.use-case';
import { GetProposedTemplateUseCase } from '~/modules/cinema-agenda/application/get-proposed-template.use-case';
import { RejectExtractionTemplateUseCase } from '~/modules/cinema-agenda/application/reject-extraction-template.use-case';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
  CINEMA_TEMPLATE_NOT_PROPOSED_REASON,
  CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import { InMemoryExtractionTemplateRepository } from '~/testing/in-memory-extraction-template.repository';

const validDefinition = {
  schemaVersion: 1 as const,
  filmContainer: { selector: '.film' },
  film: { title: { selector: '.title', transform: 'trim' as const } },
  sessionContainer: { selector: '.session' },
  session: {
    startTime: { selector: '.time', transform: 'time' as const },
    date: { selector: '.date', transform: 'date' as const },
  },
};

describe('Extraction template approval use cases', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-1';
  const cinemaId = 'cinema-1';

  let templateRepository: InMemoryExtractionTemplateRepository;
  let approveUseCase: ApproveExtractionTemplateUseCase;
  let rejectUseCase: RejectExtractionTemplateUseCase;
  let getProposedUseCase: GetProposedTemplateUseCase;

  beforeEach(async () => {
    templateRepository = new InMemoryExtractionTemplateRepository();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ApproveExtractionTemplateUseCase,
        RejectExtractionTemplateUseCase,
        GetProposedTemplateUseCase,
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

    approveUseCase = moduleRef.get(ApproveExtractionTemplateUseCase);
    rejectUseCase = moduleRef.get(RejectExtractionTemplateUseCase);
    getProposedUseCase = moduleRef.get(GetProposedTemplateUseCase);
  });

  it('approves a proposed template and leaves exactly one ACTIVE', async () => {
    const proposed = await templateRepository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.82,
      proposedFilmsCount: 2,
      proposedSessionsCount: 3,
    });

    const result = await approveUseCase.execute({
      actor,
      cityId,
      cinemaId,
      templateId: proposed.id,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.template.status).toBe('ACTIVE');
    }
    expect(
      templateRepository.getAll().filter((record) => record.status === 'ACTIVE'),
    ).toHaveLength(1);
  });

  it('rejects a proposed template', async () => {
    const proposed = await templateRepository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.82,
    });

    const result = await rejectUseCase.execute({
      actor,
      cityId,
      cinemaId,
      templateId: proposed.id,
    });

    expect(result).toEqual({ success: true });
    expect(await templateRepository.findProposedByCinemaId(cinemaId)).toBeNull();
  });

  it('returns proposal summary for get-proposed', async () => {
    await templateRepository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.82,
      proposedFilmsCount: 2,
      proposedSessionsCount: 4,
    });

    const result = await getProposedUseCase.execute({ actor, cityId, cinemaId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.proposed).toMatchObject({
        selfCheckScore: 0.82,
        filmsCount: 2,
        sessionsCount: 4,
      });
    }
  });

  it('returns forbidden when city scope is denied', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ApproveExtractionTemplateUseCase,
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

    const isolated = moduleRef.get(ApproveExtractionTemplateUseCase);
    const result = await isolated.execute({
      actor,
      cityId,
      cinemaId,
      templateId: 'missing',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
    });
  });

  it('returns not found when cinema is missing', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        GetProposedTemplateUseCase,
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

    const isolated = moduleRef.get(GetProposedTemplateUseCase);
    const result = await isolated.execute({ actor, cityId, cinemaId });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_NOT_FOUND_REASON,
    });
  });

  it('returns proposal not found when approving without candidate', async () => {
    const result = await approveUseCase.execute({
      actor,
      cityId,
      cinemaId,
      templateId: 'missing',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON,
    });
  });

  it('returns not proposed when template id does not match candidate', async () => {
    await templateRepository.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: validDefinition,
      selfCheckScore: 0.82,
    });

    const result = await approveUseCase.execute({
      actor,
      cityId,
      cinemaId,
      templateId: 'wrong-id',
    });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_TEMPLATE_NOT_PROPOSED_REASON,
    });
  });
});
