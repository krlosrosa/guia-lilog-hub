import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import {
  CINEMA_COLLECTION_JOB_NAME,
  CinemaCollectionJobEnqueuer,
  type CinemaCollectionJobData,
} from '~/core/queue/cinema-collection-job.enqueuer';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES } from '~/core/queue/queue.constants';

@Injectable()
export class BullMqCinemaCollectionJobEnqueuer extends CinemaCollectionJobEnqueuer {
  constructor(
    @InjectQueue(QUEUE_NAMES.CINEMA_COLLECTION)
    private readonly queue: Queue<CinemaCollectionJobData>,
  ) {
    super();
  }

  async enqueue(data: CinemaCollectionJobData): Promise<void> {
    await this.queue.add(CINEMA_COLLECTION_JOB_NAME, data, {
      ...DEFAULT_JOB_OPTIONS,
      attempts: 1,
    });
  }
}
