import { describe, expect, it } from 'vitest';

import {
  buildMarketingImagePrompt,
  MARKETING_IMAGE_STYLE,
} from '~/modules/marketing/application/helpers/build-marketing-image-prompt';

describe('buildMarketingImagePrompt', () => {
  it('normalizes trailing dots and appends marketing style', () => {
    const result = buildMarketingImagePrompt('Summer promo...', { colors: [] });

    expect(result).toBe(`Summer promo. ${MARKETING_IMAGE_STYLE}`);
  });

  it('includes palette hint when colors are present', () => {
    const result = buildMarketingImagePrompt('Product launch', {
      colors: [' #18181b ', '', ' #f97316 '],
    });

    expect(result).toContain('Feature the brand color palette prominently: #18181b, #f97316.');
    expect(result.endsWith(MARKETING_IMAGE_STYLE)).toBe(true);
  });

  it('trims whitespace from the base prompt', () => {
    const result = buildMarketingImagePrompt('  Fresh offer  ', { colors: [] });

    expect(result.startsWith('Fresh offer.')).toBe(true);
  });
});
