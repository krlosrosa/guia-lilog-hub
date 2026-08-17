import { Injectable, Logger } from '@nestjs/common';

import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import {
  buildMarketingImageStorageKey,
  type ImagePromptRequest,
} from '~/modules/marketing/application/helpers/extract-image-prompts';
import { MarketingPostImageRepository } from '~/modules/marketing/domain/marketing-post-image-repository.port';
import { MarketingPostRepository } from '~/modules/marketing/domain/marketing-post-repository.port';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';
import { MEDIA_ALLOWED_CONTENT_TYPES, MEDIA_MAX_FILE_SIZE_BYTES } from '~/modules/media/domain/media.constants';

export type ProcessImageGenerationInput = {
  postId: string;
  franchiseeId: string;
  prompts: ImagePromptRequest[];
  palette: BrandPalette;
};

@Injectable()
export class MarketingImageGenerationService {
  private readonly logger = new Logger(MarketingImageGenerationService.name);

  constructor(
    private readonly aiImageProvider: AiImageProviderPort,
    private readonly mediaStorage: MediaStoragePort,
    private readonly postRepository: MarketingPostRepository,
    private readonly postImageRepository: MarketingPostImageRepository,
  ) {}

  async process(input: ProcessImageGenerationInput): Promise<void> {
    await this.postRepository.updateImageStatus(input.postId, 'PENDING');
    await this.postImageRepository.deleteByPostId(input.postId);

    try {
      for (const promptRequest of input.prompts) {
        const images = await this.aiImageProvider.generate({
          prompt: promptRequest.prompt,
          palette: input.palette,
          aspectRatio: promptRequest.aspectRatio,
          variations: 1,
        });

        const image = images[0];
        if (!image) {
          continue;
        }

        const storageKey = buildMarketingImageStorageKey({
          franchiseeId: input.franchiseeId,
          postId: input.postId,
          variationIndex: promptRequest.variationIndex,
          contentType: image.contentType,
        });

        const putResult = await this.mediaStorage.putObject({
          storageKey,
          data: image.bytes,
          contentType: image.contentType,
          maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
          allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
        });

        if (!putResult.valid) {
          throw new Error(`Failed to store image: ${putResult.reason}`);
        }

        await this.postImageRepository.create({
          postId: input.postId,
          storageKey,
          aspectRatio: promptRequest.aspectRatio,
          variationIndex: promptRequest.variationIndex,
        });
      }

      await this.postRepository.updateImageStatus(input.postId, 'READY');
    } catch (error) {
      this.logger.error(
        `Image generation failed for post ${input.postId}`,
        error instanceof Error ? error.stack : String(error),
      );
      await this.postRepository.updateImageStatus(input.postId, 'FAILED');
    }
  }
}
