import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  SPLIT_SYNC_JOB_NAME,
  type SplitSyncJobData,
} from '~/core/queue/split-sync-job.enqueuer';
import { SyncSubscriptionSplitsUseCase } from '~/modules/billing/application/use-cases/sync-subscription-splits/sync-subscription-splits.use-case';

@Injectable()
@Processor(QUEUE_NAMES.SPLIT_SYNC)
export class SplitSyncProcessor extends WorkerHost {
  constructor(
    private readonly syncSubscriptionSplitsUseCase: SyncSubscriptionSplitsUseCase,
  ) {
    super();
  }

  async process(job: Job<SplitSyncJobData>): Promise<void> {
    if (job.name !== SPLIT_SYNC_JOB_NAME) {
      return;
    }

    await this.syncSubscriptionSplitsUseCase.execute({
      cityIds: job.data.cityIds,
    });
  }
}
