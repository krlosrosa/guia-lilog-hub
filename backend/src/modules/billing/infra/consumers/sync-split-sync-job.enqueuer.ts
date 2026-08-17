import { Injectable } from '@nestjs/common';

import {
  SPLIT_SYNC_JOB_NAME,
  SplitSyncJobEnqueuer,
} from '~/core/queue/split-sync-job.enqueuer';
import { SyncSubscriptionSplitsUseCase } from '~/modules/billing/application/use-cases/sync-subscription-splits/sync-subscription-splits.use-case';

@Injectable()
export class SyncSplitSyncJobEnqueuer extends SplitSyncJobEnqueuer {
  constructor(
    private readonly syncSubscriptionSplitsUseCase: SyncSubscriptionSplitsUseCase,
  ) {
    super();
  }

  async enqueueForCities(cityIds: string[]): Promise<void> {
    await this.syncSubscriptionSplitsUseCase.execute({ cityIds });
  }
}

export { SPLIT_SYNC_JOB_NAME };
