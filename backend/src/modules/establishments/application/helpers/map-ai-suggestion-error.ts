import { AI_PROVIDER_BILLING_REASON } from '~/core/ai/ai-provider.error';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import {
  AI_SUGGESTION_BILLING_REASON,
  AI_SUGGESTION_UNAVAILABLE_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';

export function mapAiSuggestionProviderError(
  error: unknown,
):
  | typeof AI_SUGGESTION_BILLING_REASON
  | typeof AI_SUGGESTION_UNAVAILABLE_REASON {
  if (error instanceof AiProviderError) {
    if (error.reason === AI_PROVIDER_BILLING_REASON) {
      return AI_SUGGESTION_BILLING_REASON;
    }
    return AI_SUGGESTION_UNAVAILABLE_REASON;
  }

  throw error;
}
