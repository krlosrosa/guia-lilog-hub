import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';

export interface GetFranchiseeMeInput {
  userId: string;
}

export interface FranchiseeMeDto {
  name: string;
  email: string;
  commissionRate: number;
  cities: FranchiseeCityDto[];
}

export type GetFranchiseeMeOutput =
  | { success: true; profile: FranchiseeMeDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class GetFranchiseeMeUseCase extends AbstractUseCase<
  GetFranchiseeMeInput,
  GetFranchiseeMeOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly userRepository: UserRepository,
  ) {
    super();
  }

  async execute(input: GetFranchiseeMeInput): Promise<GetFranchiseeMeOutput> {
    const franchisee = await this.franchiseeRepository.findByUserId(
      input.userId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const user = await this.userRepository.findById(franchisee.userId);

    if (!user) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const cities = await this.franchiseeRepository.listCitiesByFranchiseeId(
      franchisee.id,
    );

    return {
      success: true,
      profile: {
        name: franchisee.name.toString(),
        email: user.email.toString(),
        commissionRate: franchisee.commissionRate.toNumber(),
        cities,
      },
    };
  }
}
