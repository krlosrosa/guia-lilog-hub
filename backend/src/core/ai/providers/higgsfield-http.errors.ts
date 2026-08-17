import { MARKETING_AI_PROVIDER_ERROR_REASON } from '~/modules/marketing/domain/marketing-reason-codes';

export class HiggsfieldProviderError extends Error {
  readonly reason = MARKETING_AI_PROVIDER_ERROR_REASON;

  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'HiggsfieldProviderError';
  }
}

export function createHiggsfieldNetworkError(cause: unknown): HiggsfieldProviderError {
  if (cause instanceof Error && cause.name === 'AbortError') {
    return new HiggsfieldProviderError('Higgsfield request timed out', cause);
  }

  const message =
    cause instanceof Error ? cause.message : 'Higgsfield network request failed';

  return new HiggsfieldProviderError(message, cause);
}

export function createHiggsfieldHttpError(
  statusCode: number,
  message: string,
): HiggsfieldProviderError {
  return new HiggsfieldProviderError(
    `Higgsfield request failed (${statusCode}): ${message}`,
  );
}

export function extractHiggsfieldErrorMessage(body: unknown): string {
  if (typeof body === 'string' && body.trim().length > 0) {
    return body;
  }

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;

    if (typeof record.detail === 'string' && record.detail.length > 0) {
      return record.detail;
    }

    if (typeof record.message === 'string' && record.message.length > 0) {
      return record.message;
    }
  }

  return 'Higgsfield request failed';
}
