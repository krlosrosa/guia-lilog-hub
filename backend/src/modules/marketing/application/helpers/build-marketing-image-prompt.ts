import type { BrandPalette } from '~/modules/marketing/domain/marketing.types';

/**
 * Deterministic art-direction applied to every marketing image, on top of the
 * per-post `imagePrompt` produced by the agent. Reinforces an advertising-grade
 * aesthetic and forbids embedded text/logos — captions are overlaid by the
 * franqueado, and letters rendered by the model come out garbled.
 */
export const MARKETING_IMAGE_STYLE =
  'Professional social media marketing visual, high-end advertising photography, ' +
  'sharp focus, balanced composition with clean negative space for overlaid text, ' +
  'flattering natural lighting, vibrant yet realistic colors, modern Instagram aesthetic. ' +
  'No embedded text, no letters, no words, no captions, no logos, no watermarks, no frames or borders.';

export function buildMarketingImagePrompt(
  basePrompt: string,
  palette: BrandPalette,
): string {
  const segments: string[] = [basePrompt.trim().replace(/\.*$/, '') + '.'];

  const paletteHint = palette.colors
    .map((color) => color.trim())
    .filter(Boolean)
    .join(', ');
  if (paletteHint) {
    segments.push(`Feature the brand color palette prominently: ${paletteHint}.`);
  }

  segments.push(MARKETING_IMAGE_STYLE);

  return segments.join(' ');
}
