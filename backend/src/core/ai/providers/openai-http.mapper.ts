import {
  AI_PROVIDER_BILLING_REASON,
  AI_PROVIDER_INVALID_RESPONSE_REASON,
  AI_PROVIDER_TIMEOUT_REASON,
  AI_PROVIDER_UNAVAILABLE_REASON,
  AiProviderError,
  type AiProviderFailureReason,
} from '~/core/ai/ai-provider.error';

export function resolveOpenAiFailureReason(cause: unknown): AiProviderFailureReason {
  if (cause && typeof cause === 'object') {
    const record = cause as { status?: number; code?: string; message?: string; name?: string };

    if (record.name === 'AbortError') {
      return AI_PROVIDER_TIMEOUT_REASON;
    }

    if (record.status === 429 || record.code === 'insufficient_quota') {
      return AI_PROVIDER_BILLING_REASON;
    }

    if (
      typeof record.message === 'string' &&
      /no credits remaining|insufficient_quota|billing/i.test(record.message)
    ) {
      return AI_PROVIDER_BILLING_REASON;
    }

    if (typeof record.status === 'number' && record.status >= 500) {
      return AI_PROVIDER_UNAVAILABLE_REASON;
    }
  }

  if (cause instanceof Error) {
    if (cause.name === 'AbortError') {
      return AI_PROVIDER_TIMEOUT_REASON;
    }

    if (/no credits remaining|insufficient_quota|billing/i.test(cause.message)) {
      return AI_PROVIDER_BILLING_REASON;
    }
  }

  return AI_PROVIDER_UNAVAILABLE_REASON;
}

export function toAiProviderError(
  message: string,
  cause: unknown,
  reason?: AiProviderFailureReason,
): AiProviderError {
  const resolvedReason = reason ?? resolveOpenAiFailureReason(cause);
  const detail =
    cause instanceof Error && cause.message.length > 0
      ? `${message}: ${cause.message}`
      : message;

  return new AiProviderError(detail, resolvedReason, { cause });
}

export function emptyAiResponseError(message: string): AiProviderError {
  return new AiProviderError(message, AI_PROVIDER_INVALID_RESPONSE_REASON);
}
