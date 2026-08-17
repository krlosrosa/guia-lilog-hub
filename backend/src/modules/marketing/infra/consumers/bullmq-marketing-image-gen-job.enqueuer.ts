import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import {
  MARKETING_IMAGE_GEN_JOB_NAME,
  MarketingImageGenJobEnqueuer,
  type MarketingImageGenJobData,
} from '~/core/queue/marketing-image-gen-job.enqueuer';
import { DEFAULT_JOB_OPTIONS, QUEUE_NAMES } from '~/core/queue/queue.constants';

@Injectable()
export class BullMqMarketingImageGenJobEnqueuer extends MarketingImageGenJobEnqueuer {
  constructor(
    @InjectQueue(QUEUE_NAMES.MARKETING_IMAGE_GEN)
    private readonly queue: Queue<MarketingImageGenJobData>,
  ) {
    super();
  }

  async enqueue(data: MarketingImageGenJobData): Promise<void> {
    if (data.prompts.length === 0) {
      return;
    }

    await this.queue.add(MARKETING_IMAGE_GEN_JOB_NAME, data, DEFAULT_JOB_OPTIONS);
  }
}
