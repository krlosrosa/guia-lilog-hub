import { unstable_rethrow } from 'next/navigation';

export type ActionError = {
  message: string;
  reason?: string;
  statusCode?: number;
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export class DomainActionError extends Error {
  readonly reason?: string;
  readonly statusCode?: number;

  constructor(
    message: string,
    options?: { reason?: string; statusCode?: number },
  ) {
    super(message);
    this.name = 'DomainActionError';
    this.reason = options?.reason;
    this.statusCode = options?.statusCode;
  }
}

export function unwrap<T>(result: ActionResult<T>): T {
  if (result.ok) {
    return result.data;
  }
  throw new DomainActionError(result.error.message, {
    reason: result.error.reason,
    statusCode: result.error.statusCode,
  });
}

export function actionFailure(
  message: string,
  options?: { reason?: string; statusCode?: number },
): ActionResult<never> {
  return {
    ok: false,
    error: {
      message,
      reason: options?.reason,
      statusCode: options?.statusCode,
    },
  };
}

export async function runAction<T>(
  fn: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof DomainActionError) {
      return actionFailure(error.message, {
        reason: error.reason,
        statusCode: error.statusCode,
      });
    }
    const message =
      error instanceof Error ? error.message : 'Unexpected server error';
    return actionFailure(message);
  }
}
