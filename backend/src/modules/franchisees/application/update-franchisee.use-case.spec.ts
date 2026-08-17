import { Test } from '@nestjs/testing';

import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { UpdateFranchiseeUseCase } from '~/modules/franchisees/application/update-franchisee.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('UpdateFranchiseeUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  let existing: Franchisee;

  let useCase: UpdateFranchiseeUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = new Franchisee({
      id: franchiseeId,
      userId: '22222222-2222-4222-8222-222222222222',
      name: 'Original Name',
      phone: '11987654321',
      commissionRate: 10,
    });

    findById = vi.fn();
    save = vi.fn(async (franchisee: Franchisee) => franchisee);
    listCitiesByFranchiseeId = vi.fn(async () => []);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateFranchiseeUseCase,
        {
          provide: FranchiseeRepository,
          useValue: { findById, save, listCitiesByFranchiseeId },
        },
        {
          provide: SplitSyncJobEnqueuer,
          useValue: { enqueueForCities: vi.fn(async () => undefined) },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UpdateFranchiseeUseCase);
  });

  it('updates name, phone and commission rate', async () => {
    findById.mockResolvedValue(existing);

    const result = await useCase.execute({
      id: franchiseeId,
      name: 'Updated Name',
      phone: '21999887766',
      commissionRate: 25.5,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.franchisee.name).toBe('Updated Name');
      expect(result.franchisee.phone).toBe('21999887766');
      expect(result.franchisee.commissionRate).toBe(25.5);
    }
    expect(save).toHaveBeenCalledWith(existing);
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({
      id: franchiseeId,
      name: 'Updated Name',
      phone: '21999887766',
      commissionRate: 25.5,
    });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
