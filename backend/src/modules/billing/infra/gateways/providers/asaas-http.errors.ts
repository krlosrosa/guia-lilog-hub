import type { AsaasFailureReason } from '~/modules/billing/domain/billing-reason-codes';
import {
  ASAAS_CLIENT_ERROR_REASON,
  ASAAS_NETWORK_ERROR_REASON,
  ASAAS_RESPONSE_INVALID_REASON,
  ASAAS_SERVER_ERROR_REASON,
  ASAAS_TIMEOUT_REASON,
} from '~/modules/billing/domain/billing-reason-codes';

export class AsaasProviderError extends Error {
  readonly reason: AsaasFailureReason;
  readonly retryable: boolean;
  readonly statusCode?: number;

  constructor(
    message: string,
    reason: AsaasFailureReason,
    retryable: boolean,
    statusCode?: number,
  ) {
    super(message);
    this.name = 'AsaasProviderError';
    this.reason = reason;
    this.retryable = retryable;
    this.statusCode = statusCode;
  }
}

export function classifyAsaasHttpStatus(statusCode: number): {
  reason: AsaasFailureReason;
  retryable: boolean;
} {
  if (statusCode >= 400 && statusCode < 500) {
    return { reason: ASAAS_CLIENT_ERROR_REASON, retryable: false };
  }

  if (statusCode >= 500) {
    return { reason: ASAAS_SERVER_ERROR_REASON, retryable: true };
  }

  return { reason: ASAAS_RESPONSE_INVALID_REASON, retryable: false };
}

export function createNetworkError(cause: unknown): AsaasProviderError {
  if (cause instanceof Error && cause.name === 'AbortError') {
    return new AsaasProviderError(
      'Asaas request timed out',
      ASAAS_TIMEOUT_REASON,
      true,
    );
  }

  const message =
    cause instanceof Error ? cause.message : 'Asaas network request failed';

  return new AsaasProviderError(message, ASAAS_NETWORK_ERROR_REASON, true);
}

export function createHttpError(
  statusCode: number,
  message: string,
): AsaasProviderError {
  const classification = classifyAsaasHttpStatus(statusCode);

  return new AsaasProviderError(
    message,
    classification.reason,
    classification.retryable,
    statusCode,
  );
}

export function extractAsaasErrorMessage(body: unknown): string {
  if (typeof body === 'string' && body.trim().length > 0) {
    return body;
  }

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;

    if (typeof record.message === 'string' && record.message.length > 0) {
      return record.message;
    }

    if (Array.isArray(record.errors) && record.errors.length > 0) {
      const first = record.errors[0] as Record<string, unknown>;
      if (typeof first.description === 'string') {
        return first.description;
      }
    }
  }

  return 'Asaas request failed';
}
