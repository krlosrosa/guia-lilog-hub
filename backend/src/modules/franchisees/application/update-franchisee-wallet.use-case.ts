import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import {
  FRANCHISEE_NOT_FOUND_REASON,
  FRANCHISEE_WALLET_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface UpdateFranchiseeWalletInput {
  userId: string;
  walletId: string | null;
}

export interface UpdatedFranchiseeWalletDto {
  walletId: string | null;
  commissionRate: number;
}

export type UpdateFranchiseeWalletOutput =
  | { success: true; wallet: UpdatedFranchiseeWalletDto }
  | {
      success: false;
      reason:
        | typeof FRANCHISEE_NOT_FOUND_REASON
        | typeof FRANCHISEE_WALLET_DUPLICATE_REASON;
    };

@Injectable()
export class UpdateFranchiseeWalletUseCase extends AbstractUseCase<
  UpdateFranchiseeWalletInput,
  UpdateFranchiseeWalletOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly splitSyncJobEnqueuer: SplitSyncJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: UpdateFranchiseeWalletInput,
  ): Promise<UpdateFranchiseeWalletOutput> {
    const franchisee = await this.franchiseeRepository.findByUserId(
      input.userId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    if (input.walletId === null) {
      franchisee.unlinkWallet();
      await this.franchiseeRepository.save(franchisee);

      await this.enqueueSplitSync(franchisee.id);

      return {
        success: true,
        wallet: {
          walletId: null,
          commissionRate: franchisee.commissionRate.toNumber(),
        },
      };
    }

    const walletTaken = await this.franchiseeRepository.existsWalletId(
      input.walletId,
      franchisee.id,
    );

    if (walletTaken) {
      return { success: false, reason: FRANCHISEE_WALLET_DUPLICATE_REASON };
    }

    franchisee.linkWallet(input.walletId);
    await this.franchiseeRepository.save(franchisee);

    await this.enqueueSplitSync(franchisee.id);

    return {
      success: true,
      wallet: {
        walletId: franchisee.asaasWalletId?.toString() ?? null,
        commissionRate: franchisee.commissionRate.toNumber(),
      },
    };
  }

  private async enqueueSplitSync(franchiseeId: string): Promise<void> {
    const cities =
      await this.franchiseeRepository.listCitiesByFranchiseeId(franchiseeId);
    await this.splitSyncJobEnqueuer.enqueueForCities(
      cities.map((city) => city.cityId),
    );
  }
}
