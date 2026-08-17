import {
  AI_PROVIDER_BILLING_REASON,
  AiProviderError,
} from '~/core/ai/ai-provider.error';

describe('AiProviderError', () => {
  it('carries a stable reason code', () => {
    const error = new AiProviderError('billing limit', AI_PROVIDER_BILLING_REASON);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('AiProviderError');
    expect(error.reason).toBe(AI_PROVIDER_BILLING_REASON);
    expect(error.message).toBe('billing limit');
  });
});
