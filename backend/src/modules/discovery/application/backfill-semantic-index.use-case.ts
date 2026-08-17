import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { SemanticIndexJobEnqueuer } from '~/core/queue/semantic-index-job.enqueuer';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';

export type BackfillSemanticIndexInput = {
  onlyPending?: boolean;
  batchSize?: number;
};

export type BackfillSemanticIndexOutput = {
  enqueued: number;
};

const DEFAULT_BATCH_SIZE = 96;

@Injectable()
export class BackfillSemanticIndexUseCase extends AbstractUseCase<
  BackfillSemanticIndexInput,
  BackfillSemanticIndexOutput
> {
  constructor(
    private readonly semanticIndexRepository: SemanticIndexRepository,
    private readonly semanticIndexJobEnqueuer: SemanticIndexJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: BackfillSemanticIndexInput,
  ): Promise<BackfillSemanticIndexOutput> {
    const batchSize = input.batchSize ?? DEFAULT_BATCH_SIZE;
    const establishmentIds =
      await this.semanticIndexRepository.listReindexTargetIds(
        input.onlyPending ?? true,
        batchSize,
      );

    await this.semanticIndexJobEnqueuer.enqueueMany(establishmentIds);

    return { enqueued: establishmentIds.length };
  }
}
