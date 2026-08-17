import type { MarketingPostType } from '~/modules/marketing/domain/marketing.types';

export type ImagePromptRequest = {
  prompt: string;
  aspectRatio: '1:1' | '4:5' | '9:16';
  variationIndex: number;
};

export function extractImagePromptsFromPayload(
  type: MarketingPostType,
  payload: Record<string, unknown>,
): ImagePromptRequest[] {
  const prompts: ImagePromptRequest[] = [];

  if (type === 'STORIES') {
    const variations = payload.variations as Array<{
      slides?: Array<{ imagePrompt: string }>;
      aspectRatio?: string;
    }> | undefined;

    variations?.forEach((variation, variationIndex) => {
      variation.slides?.forEach((slide, slideIndex) => {
        prompts.push({
          prompt: slide.imagePrompt,
          aspectRatio: '9:16',
          variationIndex: variationIndex * 10 + slideIndex,
        });
      });
    });

    return prompts;
  }

  const variations = payload.variations as Array<{
    imagePrompt?: string;
    aspectRatio?: '1:1' | '4:5' | '9:16';
  }> | undefined;

  variations?.forEach((variation, index) => {
    if (variation.imagePrompt) {
      prompts.push({
        prompt: variation.imagePrompt,
        aspectRatio: variation.aspectRatio ?? '1:1',
        variationIndex: index,
      });
    }
  });

  return prompts;
}

export function buildMarketingImageStorageKey(input: {
  franchiseeId: string;
  postId: string;
  variationIndex: number;
  contentType: string;
}): string {
  const extension = input.contentType === 'image/png' ? 'png' : 'jpg';
  return `marketing/${input.franchiseeId}/${input.postId}/variation-${input.variationIndex}.${extension}`;
}
