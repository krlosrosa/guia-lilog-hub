import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { FRANCHISEE_NOT_FOUND_REASON } from '~/modules/franchisees/domain/franchisee-reason-codes';
import {
  FranchiseeRepository,
  type FranchiseeCityDto,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import type { IFranchiseeDto } from '~/modules/franchisees/domain/franchisee.entity';

export interface GetFranchiseeInput {
  id: string;
}

export interface FranchiseeDetailDto extends IFranchiseeDto {
  email: string;
  cities: FranchiseeCityDto[];
}

export type GetFranchiseeOutput =
  | { success: true; franchisee: FranchiseeDetailDto }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON };

@Injectable()
export class GetFranchiseeUseCase extends AbstractUseCase<
  GetFranchiseeInput,
  GetFranchiseeOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly userRepository: UserRepository,
  ) {
    super();
  }

  async execute(input: GetFranchiseeInput): Promise<GetFranchiseeOutput> {
    const existing = await this.franchiseeRepository.findById(input.id);

    if (!existing) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const user = await this.userRepository.findById(existing.userId);

    if (!user) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const cities = await this.franchiseeRepository.listCitiesByFranchiseeId(
      existing.id,
    );

    return {
      success: true,
      franchisee: {
        ...existing.toDto(),
        email: user.email.toString(),
        cities,
      },
    };
  }
}
