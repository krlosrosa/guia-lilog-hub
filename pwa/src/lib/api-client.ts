import 'server-only';

import { env } from '~/env';

export const BACKEND_UNAVAILABLE_REASON = 'BACKEND_UNAVAILABLE' as const;

export class BackendFetchError extends Error {
  readonly reason = BACKEND_UNAVAILABLE_REASON;

  constructor(cause?: unknown) {
    super('fetch failed');
    this.name = 'BackendFetchError';
    this.cause = cause;
  }
}

export class ApiNotFoundError extends Error {
  readonly status = 404;

  constructor() {
    super('Resource not found');
    this.name = 'ApiNotFoundError';
  }
}

function toBackendFetchError(error: unknown): BackendFetchError {
  if (error instanceof BackendFetchError) {
    return error;
  }

  if (
    error instanceof TypeError &&
    (error.message === 'fetch failed' || error.cause != null)
  ) {
    return new BackendFetchError(error);
  }

  if (error instanceof AggregateError) {
    return new BackendFetchError(error);
  }

  throw error;
}

function resolveBackendUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${env.BACKEND_BASE_URL}${normalized}`;
}

async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  let response: Response;

  try {
    response = await fetch(resolveBackendUrl(path), init);
  } catch (error) {
    throw toBackendFetchError(error);
  }

  return response;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  if (response.status === 404) {
    throw new ApiNotFoundError();
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `API request failed (${response.status}): ${text || response.statusText}`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const apiClient = {
  async get<T>(path: string, init?: Omit<RequestInit, 'body' | 'method'>) {
    const response = await apiFetch(path, { ...init, method: 'GET' });
    return parseJsonResponse<T>(response);
  },
};
