import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface SwapFranchiseeCityInput {
  franchiseeId: string;
  fromCityId: string;
  toCityId: string;
}

export type SwapFranchiseeCityOutput =
  | { success: true }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_INACTIVE_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_OCCUPIED_REASON };

@Injectable()
export class SwapFranchiseeCityUseCase extends AbstractUseCase<
  SwapFranchiseeCityInput,
  SwapFranchiseeCityOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly cityRepository: CityRepository,
    private readonly splitSyncJobEnqueuer: SplitSyncJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: SwapFranchiseeCityInput,
  ): Promise<SwapFranchiseeCityOutput> {
    const franchisee = await this.franchiseeRepository.findById(
      input.franchiseeId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const city = await this.cityRepository.findById(input.toCityId);

    if (!city || !city.isActive) {
      return { success: false, reason: FRANCHISEE_CITY_INACTIVE_REASON };
    }

    const occupied =
      await this.franchiseeRepository.hasActiveFranchiseeOnCity(
        input.toCityId,
        input.franchiseeId,
      );

    if (occupied) {
      return { success: false, reason: FRANCHISEE_CITY_OCCUPIED_REASON };
    }

    await this.franchiseeRepository.swapCity(
      input.franchiseeId,
      input.fromCityId,
      input.toCityId,
    );

    await this.splitSyncJobEnqueuer.enqueueForCities([
      input.fromCityId,
      input.toCityId,
    ]);

    return { success: true };
  }
}
