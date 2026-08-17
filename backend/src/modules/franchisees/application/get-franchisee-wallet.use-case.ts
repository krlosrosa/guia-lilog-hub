import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface GetFranchiseeWalletInput {
  userId: string;
}

export interface FranchiseeWalletDto {
  walletId: string | null;
  commissionRate: number;
}

export type GetFranchiseeWalletOutput =
  | { success: true; wallet: FranchiseeWalletDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class GetFranchiseeWalletUseCase extends AbstractUseCase<
  GetFranchiseeWalletInput,
  GetFranchiseeWalletOutput
> {
  constructor(private readonly franchiseeRepository: FranchiseeRepository) {
    super();
  }

  async execute(
    input: GetFranchiseeWalletInput,
  ): Promise<GetFranchiseeWalletOutput> {
    const franchisee = await this.franchiseeRepository.findByUserId(
      input.userId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    return {
      success: true,
      wallet: {
        walletId: franchisee.asaasWalletId?.toString() ?? null,
        commissionRate: franchisee.commissionRate.toNumber(),
      },
    };
  }
}
