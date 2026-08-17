export const AI_PROVIDER_BILLING_REASON = 'AI_PROVIDER_BILLING' as const;
export const AI_PROVIDER_TIMEOUT_REASON = 'AI_PROVIDER_TIMEOUT' as const;
export const AI_PROVIDER_UNAVAILABLE_REASON = 'AI_PROVIDER_UNAVAILABLE' as const;
export const AI_PROVIDER_INVALID_RESPONSE_REASON =
  'AI_PROVIDER_INVALID_RESPONSE' as const;

export type AiProviderFailureReason =
  | typeof AI_PROVIDER_BILLING_REASON
  | typeof AI_PROVIDER_TIMEOUT_REASON
  | typeof AI_PROVIDER_UNAVAILABLE_REASON
  | typeof AI_PROVIDER_INVALID_RESPONSE_REASON;

export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly reason: AiProviderFailureReason,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AiProviderError';
  }
}
