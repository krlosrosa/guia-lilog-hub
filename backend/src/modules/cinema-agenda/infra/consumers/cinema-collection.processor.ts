import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import {
  CINEMA_COLLECTION_JOB_NAME,
  type CinemaCollectionJobData,
} from '~/core/queue/cinema-collection-job.enqueuer';
import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';

@Processor(QUEUE_NAMES.CINEMA_COLLECTION)
@Injectable()
export class CinemaCollectionProcessor extends WorkerHost {
  constructor(
    private readonly runCinemaCollectionUseCase: RunCinemaCollectionUseCase,
  ) {
    super();
  }

  async process(job: Job<CinemaCollectionJobData>): Promise<void> {
    if (job.name !== CINEMA_COLLECTION_JOB_NAME) {
      return;
    }

    await this.runCinemaCollectionUseCase.execute({ runId: job.data.runId });
  }
}
