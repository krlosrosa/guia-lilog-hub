import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

import { AiImageProviderPort } from '~/core/ai/ai-image.provider.abstract';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import type { BrandColorPalette, GeneratedImage } from '~/core/ai/ai.types';
import {
  emptyAiResponseError,
  toAiProviderError,
} from '~/core/ai/providers/openai-http.mapper';
import { buildMarketingImagePrompt } from '~/modules/marketing/application/helpers/build-marketing-image-prompt';

const ASPECT_RATIO_TO_SIZE: Record<'1:1' | '4:5' | '9:16', '1024x1024' | '1024x1536'> =
  {
    '1:1': '1024x1024',
    '4:5': '1024x1536',
    '9:16': '1024x1536',
  };

type ImageQuality = 'auto' | 'low' | 'medium' | 'high';

function usesGptImageModel(model: string): boolean {
  return model.startsWith('gpt-image');
}

@Injectable()
export class OpenAiImageProvider extends AiImageProviderPort {
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly quality: ImageQuality;

  constructor(
    private readonly configService: ConfigService,
    private readonly usageLogger: AiUsageLogger,
  ) {
    super();
    this.client = new OpenAI({
      apiKey: this.configService.getOrThrow<string>('OPENAI_API_KEY'),
      timeout: 120_000,
    });
    this.model = this.configService.get<string>(
      'OPENAI_IMAGE_MODEL',
      'gpt-image-1',
    );
    this.quality = this.configService.get<ImageQuality>(
      'OPENAI_IMAGE_QUALITY',
      'high',
    );
  }

  async generate(input: {
    prompt: string;
    palette: BrandColorPalette;
    aspectRatio: '1:1' | '4:5' | '9:16';
    variations: number;
  }): Promise<GeneratedImage[]> {
    const fullPrompt = buildMarketingImagePrompt(
      input.prompt,
      input.palette as { colors: string[] },
    );

    try {
      const response = await this.client.images.generate({
        model: this.model,
        prompt: fullPrompt,
        n: Math.min(input.variations, 4),
        size: ASPECT_RATIO_TO_SIZE[input.aspectRatio],
        ...(usesGptImageModel(this.model)
          ? { quality: this.quality }
          : { response_format: 'b64_json' as const }),
      });

      const images: GeneratedImage[] = [];
      for (const item of response.data ?? []) {
        if (!item.b64_json) {
          continue;
        }
        images.push({
          bytes: Buffer.from(item.b64_json, 'base64'),
          contentType: 'image/png',
        });
      }

      if (images.length === 0) {
        throw emptyAiResponseError('OpenAI returned no image data');
      }

      this.usageLogger.logUsage({
        capability: 'image',
        consumer: 'openai-image',
        model: this.model,
      });

      return images;
    } catch (error) {
      if (error instanceof AiProviderError) {
        throw error;
      }
      throw toAiProviderError('Failed to generate images', error);
    }
  }
}
