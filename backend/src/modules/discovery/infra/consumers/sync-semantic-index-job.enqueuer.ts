import { Injectable } from '@nestjs/common';

import {
  SEMANTIC_INDEX_JOB_NAME,
  SemanticIndexJobEnqueuer,
  type SemanticIndexJobData,
} from '~/core/queue/semantic-index-job.enqueuer';
import { IndexEstablishmentUseCase } from '~/modules/discovery/application/index-establishment.use-case';

@Injectable()
export class SyncSemanticIndexJobEnqueuer extends SemanticIndexJobEnqueuer {
  constructor(
    private readonly indexEstablishmentUseCase: IndexEstablishmentUseCase,
  ) {
    super();
  }

  async enqueue(data: SemanticIndexJobData): Promise<void> {
    await this.indexEstablishmentUseCase.execute({
      establishmentId: data.establishmentId,
    });
  }
}

export { SEMANTIC_INDEX_JOB_NAME };
