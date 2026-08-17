import { Test } from '@nestjs/testing';

import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { UpdateFranchiseeWalletUseCase } from '~/modules/franchisees/application/update-franchisee-wallet.use-case';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_WALLET_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

describe('UpdateFranchiseeWalletUseCase', () => {
  const userId = '22222222-2222-4222-8222-222222222222';
  const franchiseeId = '11111111-1111-4111-8111-111111111111';
  const walletId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  let useCase: UpdateFranchiseeWalletUseCase;
  let findByUserId: ReturnType<typeof vi.fn>;
  let existsWalletId: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let listCitiesByFranchiseeId: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findByUserId = vi.fn();
    existsWalletId = vi.fn();
    save = vi.fn(async (franchisee: Franchisee) => franchisee);
    listCitiesByFranchiseeId = vi.fn(async () => []);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateFranchiseeWalletUseCase,
        {
          provide: FranchiseeRepository,
          useValue: {
            findByUserId,
            existsWalletId,
            save,
            listCitiesByFranchiseeId,
          },
        },
        {
          provide: SplitSyncJobEnqueuer,
          useValue: { enqueueForCities: vi.fn(async () => undefined) },
        },
      ],
    }).compile();

    useCase = moduleRef.get(UpdateFranchiseeWalletUseCase);
  });

  it('links wallet for the authenticated franchisee', async () => {
    const franchisee = new Franchisee({
      id: franchiseeId,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
    });

    findByUserId.mockResolvedValue(franchisee);
    existsWalletId.mockResolvedValue(false);

    const result = await useCase.execute({ userId, walletId });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.wallet).toEqual({
        walletId,
        commissionRate: 12.5,
      });
    }
    expect(save).toHaveBeenCalledWith(franchisee);
  });

  it('unlinks wallet when walletId is null', async () => {
    const franchisee = new Franchisee({
      id: franchiseeId,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
      asaasWalletId: walletId,
    });

    findByUserId.mockResolvedValue(franchisee);

    const result = await useCase.execute({ userId, walletId: null });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.wallet.walletId).toBeNull();
    }
    expect(existsWalletId).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith(franchisee);
  });

  it('returns FRANCHISEE_NOT_FOUND when profile is missing', async () => {
    findByUserId.mockResolvedValue(null);

    const result = await useCase.execute({ userId, walletId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_NOT_FOUND_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns FRANCHISEE_WALLET_DUPLICATE when wallet belongs to another franchisee', async () => {
    const franchisee = new Franchisee({
      id: franchiseeId,
      userId,
      name: 'João Silva',
      phone: '11987654321',
      commissionRate: 12.5,
    });

    findByUserId.mockResolvedValue(franchisee);
    existsWalletId.mockResolvedValue(true);

    const result = await useCase.execute({ userId, walletId });

    expect(result).toEqual({
      success: false,
      reason: FRANCHISEE_WALLET_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });
});
