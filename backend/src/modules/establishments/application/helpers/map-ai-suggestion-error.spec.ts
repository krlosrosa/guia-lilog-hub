import { AI_PROVIDER_BILLING_REASON } from '~/core/ai/ai-provider.error';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import { mapAiSuggestionProviderError } from '~/modules/establishments/application/helpers/map-ai-suggestion-error';
import {
  AI_SUGGESTION_BILLING_REASON,
  AI_SUGGESTION_UNAVAILABLE_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

describe('mapAiSuggestionProviderError', () => {
  it('maps billing errors', () => {
    expect(
      mapAiSuggestionProviderError(
        new AiProviderError('billing', AI_PROVIDER_BILLING_REASON),
      ),
    ).toBe(AI_SUGGESTION_BILLING_REASON);
  });

  it('maps other provider errors to unavailable', () => {
    expect(
      mapAiSuggestionProviderError(
        new AiProviderError('timeout', 'AI_PROVIDER_TIMEOUT'),
      ),
    ).toBe(AI_SUGGESTION_UNAVAILABLE_REASON);
  });
});
