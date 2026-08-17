import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  SPLIT_SYNC_JOB_NAME,
  SplitSyncJobEnqueuer,
  type SplitSyncJobData,
} from '~/core/queue/split-sync-job.enqueuer';

@Injectable()
export class BullMqSplitSyncJobEnqueuer extends SplitSyncJobEnqueuer {
  constructor(
    @InjectQueue(QUEUE_NAMES.SPLIT_SYNC)
    private readonly queue: Queue<SplitSyncJobData>,
  ) {
    super();
  }

  async enqueueForCities(cityIds: string[]): Promise<void> {
    const uniqueCityIds = [...new Set(cityIds.filter(Boolean))];

    if (uniqueCityIds.length === 0) {
      return;
    }

    await this.queue.add(SPLIT_SYNC_JOB_NAME, { cityIds: uniqueCityIds });
  }
}
