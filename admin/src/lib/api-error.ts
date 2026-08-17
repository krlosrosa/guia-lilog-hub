import type { ApiErrorPayload } from '~/lib/api-client';

export function extractApiReason(payload: ApiErrorPayload): string | undefined {
  if (payload.reason) {
    return payload.reason;
  }

  const { message } = payload;
  if (message && typeof message === 'object' && !Array.isArray(message)) {
    const nested = message as { reason?: string };
    return nested.reason;
  }

  return undefined;
}
