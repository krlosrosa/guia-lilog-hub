import { AiProviderError } from '~/core/ai/ai-provider.error';
import { mapOpenAiProviderError } from '~/modules/marketing/application/helpers/map-openai-provider-error';
import { MARKETING_AI_PROVIDER_ERROR_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

describe('mapOpenAiProviderError', () => {
  it('maps AiProviderError to marketing reason code', () => {
    expect(
      mapOpenAiProviderError(new AiProviderError('provider failed')),
    ).toBe(MARKETING_AI_PROVIDER_ERROR_REASON);
  });

  it('rethrows unknown errors', () => {
    const error = new Error('unexpected');
    expect(() => mapOpenAiProviderError(error)).toThrow(error);
  });
});
