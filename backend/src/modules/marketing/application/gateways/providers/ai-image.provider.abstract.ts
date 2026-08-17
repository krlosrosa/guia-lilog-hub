import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

export type GeneratedImage = {
  bytes: Buffer;
  contentType: string;
};

export abstract class AiImageProviderPort {
  abstract generate(input: {
    prompt: string;
    palette: BrandPalette;
    aspectRatio: '1:1' | '4:5' | '9:16';
    variations: number;
  }): Promise<GeneratedImage[]>;
}
