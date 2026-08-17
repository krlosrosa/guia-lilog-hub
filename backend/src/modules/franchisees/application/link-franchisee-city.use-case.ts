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

export interface LinkFranchiseeCityInput {
  franchiseeId: string;
  cityId: string;
}

export type LinkFranchiseeCityOutput =
  | { success: true }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_INACTIVE_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_OCCUPIED_REASON };

@Injectable()
export class LinkFranchiseeCityUseCase extends AbstractUseCase<
  LinkFranchiseeCityInput,
  LinkFranchiseeCityOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly cityRepository: CityRepository,
    private readonly splitSyncJobEnqueuer: SplitSyncJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: LinkFranchiseeCityInput,
  ): Promise<LinkFranchiseeCityOutput> {
    const franchisee = await this.franchiseeRepository.findById(
      input.franchiseeId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const city = await this.cityRepository.findById(input.cityId);

    if (!city || !city.isActive) {
      return { success: false, reason: FRANCHISEE_CITY_INACTIVE_REASON };
    }

    const occupied =
      await this.franchiseeRepository.hasActiveFranchiseeOnCity(
        input.cityId,
        input.franchiseeId,
      );

    if (occupied) {
      return { success: false, reason: FRANCHISEE_CITY_OCCUPIED_REASON };
    }

    await this.franchiseeRepository.linkCity(input.franchiseeId, input.cityId);

    await this.splitSyncJobEnqueuer.enqueueForCities([input.cityId]);

    return { success: true };
  }
}
