import { describe, expect, it } from 'vitest';

import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';
import {
  OpenAiProviderError,
  resolveOpenAiFailureReason,
} from '~/modules/marketing/infra/gateways/providers/openai-http.errors';

describe('resolveOpenAiFailureReason', () => {
  it('maps OpenAI 429 to billing reason', () => {
    expect(
      resolveOpenAiFailureReason({
        status: 429,
        message: 'You have no credits remaining.',
      }),
    ).toBe(MARKETING_AI_PROVIDER_BILLING_REASON);
  });

  it('defaults to generic provider error', () => {
    expect(resolveOpenAiFailureReason(new Error('timeout'))).toBe(
      MARKETING_AI_PROVIDER_ERROR_REASON,
    );
  });
});

describe('OpenAiProviderError', () => {
  it('carries billing reason when provided', () => {
    const error = new OpenAiProviderError(
      'Failed',
      new Error('no credits'),
      MARKETING_AI_PROVIDER_BILLING_REASON,
    );

    expect(error.reason).toBe(MARKETING_AI_PROVIDER_BILLING_REASON);
  });
});
