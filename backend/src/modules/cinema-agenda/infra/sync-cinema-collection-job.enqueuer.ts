import { Injectable } from '@nestjs/common';

import {
  CINEMA_COLLECTION_JOB_NAME,
  CinemaCollectionJobEnqueuer,
  type CinemaCollectionJobData,
} from '~/core/queue/cinema-collection-job.enqueuer';
import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';

@Injectable()
export class SyncCinemaCollectionJobEnqueuer extends CinemaCollectionJobEnqueuer {
  constructor(
    private readonly runCinemaCollectionUseCase: RunCinemaCollectionUseCase,
  ) {
    super();
  }

  async enqueue(data: CinemaCollectionJobData): Promise<void> {
    await this.runCinemaCollectionUseCase.execute({ runId: data.runId });
  }
}

export { CINEMA_COLLECTION_JOB_NAME };
