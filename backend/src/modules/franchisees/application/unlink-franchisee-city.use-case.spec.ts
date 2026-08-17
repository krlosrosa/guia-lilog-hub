import { Test } from '@nestjs/testing';

import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { UnlinkFranchiseeCityUseCase } from '~/modules/franchisees/application/unlink-franchisee-city.use-case';
import {
  FRANCHISEE_LAST_CITY_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('UnlinkFranchiseeCityUseCase', () => {
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const cityId = '33333333-3333-4333-8333-333333333333';
  let existing: Franchisee;

  let useCase: UnlinkFranchiseeCityUseCase;
  let findById: ReturnType<typeof vi.fn>;
  let countCities: ReturnType<typeof vi.fn>;
  let unlinkCity: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existing = new Franchisee({
      id: franchiseeId,
      userId: '22222222-2222-4222-8222-222222222222',
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 10,
    });

    findById = vi.fn();
    countCities = vi.fn();
    unlinkCity = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UnlinkFranchiseeCityUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findById,
            countCities,
            unlinkCity,
          },
        },
        {
          provide: SplitSyncJobEnqueuer,
          useValue: { enqueueForCities: vi.fn(async () => undefined) },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UnlinkFranchiseeCityUseCase);
  });

  it('unlinks a city when franchisee has more than one city', async () => {
    findById.mockResolvedValue(existing);
    countCities.mockResolvedValue(2);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({ success: true });
    expect(countCities).toHaveBeenCalledWith(franchiseeId);
    expect(unlinkCity).toHaveBeenCalledWith(franchiseeId, cityId);
  });

  it('returns FRANCHISEE_LAST_CITY when removing the only linked city', async () => {
    findById.mockResolvedValue(existing);
    countCities.mockResolvedValue(1);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_LAST_CITY_REASON,
    });
    expect(unlinkCity).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_NOT_FOUND when franchisee does not exist', async () => {
    findById.mockResolvedValue(null);

    const result = await useCase.execute({ franchiseeId, cityId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(countCities).not.toHaveBeenCalled();
    expect(unlinkCity).not.toHaveBeenCalled();
  });
});
