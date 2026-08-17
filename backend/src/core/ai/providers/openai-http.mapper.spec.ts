import {
  AI_PROVIDER_BILLING_REASON,
  AI_PROVIDER_UNAVAILABLE_REASON,
  AiProviderError,
} from '~/core/ai/ai-provider.error';
import {
  resolveOpenAiFailureReason,
  toAiProviderError,
} from '~/core/ai/providers/openai-http.mapper';

describe('resolveOpenAiFailureReason', () => {
  it('maps OpenAI 429 to billing reason', () => {
    expect(
      resolveOpenAiFailureReason({
        status: 429,
        message: 'You have no credits remaining.',
      }),
    ).toBe(AI_PROVIDER_BILLING_REASON);
  });

  it('defaults to unavailable for unknown errors', () => {
    expect(resolveOpenAiFailureReason(new Error('timeout'))).toBe(
      AI_PROVIDER_UNAVAILABLE_REASON,
    );
  });
});

describe('toAiProviderError', () => {
  it('carries billing reason when mapped from cause', () => {
    const error = toAiProviderError(
      'Failed',
      new Error('no credits remaining'),
    );

    expect(error).toBeInstanceOf(AiProviderError);
    expect(error.reason).toBe(AI_PROVIDER_BILLING_REASON);
  });
});
