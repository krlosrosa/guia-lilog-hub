import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SplitSyncJobEnqueuer } from '~/core/queue/split-sync-job.enqueuer';
import {
  FRANCHISEE_LAST_CITY_REASON,
  FRANCHISEE_NOT_FOUND_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface UnlinkFranchiseeCityInput {
  franchiseeId: string;
  cityId: string;
}

export type UnlinkFranchiseeCityOutput =
  | { success: true }
  | { success: false; reason: typeof FRANCHISEE_NOT_FOUND_REASON }
  | { success: false; reason: typeof FRANCHISEE_LAST_CITY_REASON };

@Injectable()
export class UnlinkFranchiseeCityUseCase extends AbstractUseCase<
  UnlinkFranchiseeCityInput,
  UnlinkFranchiseeCityOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly splitSyncJobEnqueuer: SplitSyncJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: UnlinkFranchiseeCityInput,
  ): Promise<UnlinkFranchiseeCityOutput> {
    const franchisee = await this.franchiseeRepository.findById(
      input.franchiseeId,
    );

    if (!franchisee) {
      return { success: false, reason: FRANCHISEE_NOT_FOUND_REASON };
    }

    const cityCount = await this.franchiseeRepository.countCities(
      input.franchiseeId,
    );

    if (cityCount <= 1) {
      return { success: false, reason: FRANCHISEE_LAST_CITY_REASON };
    }

    await this.franchiseeRepository.unlinkCity(
      input.franchiseeId,
      input.cityId,
    );

    await this.splitSyncJobEnqueuer.enqueueForCities([input.cityId]);

    return { success: true };
  }
}
