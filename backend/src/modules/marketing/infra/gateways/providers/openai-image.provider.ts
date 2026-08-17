import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

import {
  AiImageProviderPort,
  type GeneratedImage,
} from '~/modules/marketing/application/gateways/providers/ai-image.provider.abstract';
import { buildMarketingImagePrompt } from '~/modules/marketing/application/helpers/build-marketing-image-prompt';
import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';
import { OpenAiProviderError } from '~/modules/marketing/infra/gateways/providers/openai-http.errors';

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

  constructor(private readonly configService: ConfigService) {
    super();
    this.client = new OpenAI({
      apiKey: this.configService.getOrThrow<string>('OPENAI_API_KEY'),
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
    palette: BrandPalette;
    aspectRatio: '1:1' | '4:5' | '9:16';
    variations: number;
  }): Promise<GeneratedImage[]> {
    const fullPrompt = buildMarketingImagePrompt(input.prompt, input.palette);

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
        throw new OpenAiProviderError('OpenAI returned no image data');
      }

      return images;
    } catch (error) {
      if (error instanceof OpenAiProviderError) {
        throw error;
      }
      throw new OpenAiProviderError('Failed to generate images', error);
    }
  }
}
