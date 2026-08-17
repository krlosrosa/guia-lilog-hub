import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  SEMANTIC_INDEX_JOB_NAME,
  SemanticIndexJobEnqueuer,
  type SemanticIndexJobData,
} from '~/core/queue/semantic-index-job.enqueuer';

@Injectable()
export class BullMqSemanticIndexJobEnqueuer extends SemanticIndexJobEnqueuer {
  constructor(
    @InjectQueue(QUEUE_NAMES.SEMANTIC_INDEX)
    private readonly queue: Queue<SemanticIndexJobData>,
  ) {
    super();
  }

  async enqueue(data: SemanticIndexJobData): Promise<void> {
    await this.queue.add(SEMANTIC_INDEX_JOB_NAME, data, DEFAULT_JOB_OPTIONS);
  }
}
