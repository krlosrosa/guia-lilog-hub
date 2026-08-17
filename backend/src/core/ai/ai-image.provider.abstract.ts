import type { BrandColorPalette, GeneratedImage } from '~/core/ai/ai.types';

export abstract class AiImageProviderPort {
  abstract generate(input: {
    prompt: string;
    palette: BrandColorPalette;
    aspectRatio: '1:1' | '4:5' | '9:16';
    variations: number;
  }): Promise<GeneratedImage[]>;
}
