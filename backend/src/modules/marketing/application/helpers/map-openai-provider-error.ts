import {
  AI_PROVIDER_BILLING_REASON,
} from '~/core/ai/ai-provider.error';
import { AiProviderError } from '~/core/ai/ai-provider.error';
import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';

export function mapAiProviderError(
  error: unknown,
):
  | typeof MARKETING_AI_PROVIDER_BILLING_REASON
  | typeof MARKETING_AI_PROVIDER_ERROR_REASON {
  if (error instanceof AiProviderError) {
    if (error.reason === AI_PROVIDER_BILLING_REASON) {
      return MARKETING_AI_PROVIDER_BILLING_REASON;
    }
    return MARKETING_AI_PROVIDER_ERROR_REASON;
  }

  throw error;
}

/** @deprecated Use mapAiProviderError */
export const mapOpenAiProviderError = mapAiProviderError;
