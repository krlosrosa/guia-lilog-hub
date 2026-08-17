import {
  MARKETING_AI_PROVIDER_BILLING_REASON,
  MARKETING_AI_PROVIDER_ERROR_REASON,
} from '~/modules/marketing/domain/marketing-reason-codes';

export class OpenAiProviderError extends Error {
  readonly reason:
    | typeof MARKETING_AI_PROVIDER_ERROR_REASON
    | typeof MARKETING_AI_PROVIDER_BILLING_REASON;

  constructor(
    message: string,
    cause?: unknown,
    reason:
      | typeof MARKETING_AI_PROVIDER_ERROR_REASON
      | typeof MARKETING_AI_PROVIDER_BILLING_REASON = MARKETING_AI_PROVIDER_ERROR_REASON,
  ) {
    const detail =
      cause instanceof Error && cause.message.length > 0
        ? `${message}: ${cause.message}`
        : message;
    super(detail, { cause });
    this.name = 'OpenAiProviderError';
    this.reason = reason;
  }
}

export function resolveOpenAiFailureReason(cause: unknown):
  | typeof MARKETING_AI_PROVIDER_ERROR_REASON
  | typeof MARKETING_AI_PROVIDER_BILLING_REASON {
  if (cause && typeof cause === 'object') {
    const record = cause as { status?: number; code?: string; message?: string };

    if (record.status === 429 || record.code === 'insufficient_quota') {
      return MARKETING_AI_PROVIDER_BILLING_REASON;
    }

    if (
      typeof record.message === 'string' &&
      /no credits remaining|insufficient_quota|billing/i.test(record.message)
    ) {
      return MARKETING_AI_PROVIDER_BILLING_REASON;
    }
  }

  if (
    cause instanceof Error &&
    /no credits remaining|insufficient_quota|billing/i.test(cause.message)
  ) {
    return MARKETING_AI_PROVIDER_BILLING_REASON;
  }

  return MARKETING_AI_PROVIDER_ERROR_REASON;
}
