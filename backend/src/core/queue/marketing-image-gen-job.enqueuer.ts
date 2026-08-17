import type { ImagePromptRequest } from '~/modules/marketing/application/helpers/extract-image-prompts';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

export const MARKETING_IMAGE_GEN_JOB_NAME = 'marketing-image-gen';

export type MarketingImageGenJobData = {
  postId: string;
  franchiseeId: string;
  prompts: ImagePromptRequest[];
  palette: BrandPalette;
};

export abstract class MarketingImageGenJobEnqueuer {
  abstract enqueue(data: MarketingImageGenJobData): Promise<void>;
}
