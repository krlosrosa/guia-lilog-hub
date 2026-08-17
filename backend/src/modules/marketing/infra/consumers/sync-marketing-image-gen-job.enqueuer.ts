import { Injectable } from '@nestjs/common';

import {
  MARKETING_IMAGE_GEN_JOB_NAME,
  MarketingImageGenJobEnqueuer,
  type MarketingImageGenJobData,
} from '~/core/queue/marketing-image-gen-job.enqueuer';
import { MarketingImageGenerationService } from '~/modules/marketing/application/services/marketing-image-generation.service';

@Injectable()
export class SyncMarketingImageGenJobEnqueuer extends MarketingImageGenJobEnqueuer {
  constructor(
    private readonly imageGenerationService: MarketingImageGenerationService,
  ) {
    super();
  }

  async enqueue(data: MarketingImageGenJobData): Promise<void> {
    if (data.prompts.length === 0) {
      return;
    }

    await this.imageGenerationService.process(data);
  }
}

export { MARKETING_IMAGE_GEN_JOB_NAME };
