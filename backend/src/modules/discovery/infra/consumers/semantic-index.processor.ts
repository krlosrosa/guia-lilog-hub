import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  SEMANTIC_INDEX_JOB_NAME,
  type SemanticIndexJobData,
} from '~/core/queue/semantic-index-job.enqueuer';
import { IndexEstablishmentUseCase } from '~/modules/discovery/application/index-establishment.use-case';

@Processor(QUEUE_NAMES.SEMANTIC_INDEX)
@Injectable()
export class SemanticIndexProcessor extends WorkerHost {
  constructor(
    private readonly indexEstablishmentUseCase: IndexEstablishmentUseCase,
  ) {
    super();
  }

  async process(job: Job<SemanticIndexJobData>): Promise<void> {
    if (job.name !== SEMANTIC_INDEX_JOB_NAME) {
      return;
    }

    await this.indexEstablishmentUseCase.execute({
      establishmentId: job.data.establishmentId,
    });
  }
}
