import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import {
  MARKETING_IMAGE_GEN_JOB_NAME,
  type MarketingImageGenJobData,
} from '~/core/queue/marketing-image-gen-job.enqueuer';
import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import { MarketingImageGenerationService } from '~/modules/marketing/application/services/marketing-image-generation.service';

@Injectable()
@Processor(QUEUE_NAMES.MARKETING_IMAGE_GEN)
export class MarketingImageGenProcessor extends WorkerHost {
  constructor(
    private readonly imageGenerationService: MarketingImageGenerationService,
  ) {
    super();
  }

  async process(job: Job<MarketingImageGenJobData>): Promise<void> {
    if (job.name !== MARKETING_IMAGE_GEN_JOB_NAME) {
      return;
    }

    await this.imageGenerationService.process(job.data);
  }
}
