import 'server-only';

import { redirect } from 'next/navigation';

import { env } from '~/env';

import {
  clearSessionCookies,
  getAccessTokenFromCookies,
  getCityContextFromCookies,
} from '~/lib/session-cookies';

type ApiClientRequestInit = Omit<RequestInit, 'body'> & {
  body?: BodyInit | Record<string, unknown> | null;
};

export const BACKEND_UNAVAILABLE_REASON = 'BACKEND_UNAVAILABLE' as const;

export class BackendFetchError extends Error {
  readonly reason = BACKEND_UNAVAILABLE_REASON;

  constructor(cause?: unknown) {
    super('fetch failed');
    this.name = 'BackendFetchError';
    this.cause = cause;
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

function isAuthBackendPath(path: string): boolean {
  return path.includes('/v1/auth/');
}

function requiresCityContextHeader(path: string): boolean {
  return (
    path.startsWith('/v1/establishments') ||
    path.startsWith('/v1/billing/establishments') ||
    path.startsWith('/v1/billing/checkout-sessions')
  );
}

function resolveBackendUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${env.BACKEND_BASE_URL}${normalized}`;
}

async function apiFetch(
  path: string,
  init: ApiClientRequestInit = {},
): Promise<Response> {
  const token = await getAccessTokenFromCookies();

  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (requiresCityContextHeader(path)) {
    const cityContext = await getCityContextFromCookies();
    if (cityContext) {
      headers.set('X-City-Context', cityContext);
    }
  }

  const body = init.body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (!isFormData && body != null && !(body instanceof Blob)) {
    headers.set('Content-Type', 'application/json');
  }

  const fetchInit: RequestInit = {
    ...init,
    headers,
    body:
      body == null || isFormData || body instanceof Blob
        ? (body as BodyInit | null | undefined)
        : JSON.stringify(body),
  };

  let response: Response;
  try {
    response = await fetch(resolveBackendUrl(path), fetchInit);
  } catch (error) {
    throw toBackendFetchError(error);
  }

  if (response.status === 401 && !isAuthBackendPath(path)) {
    await clearSessionCookies();
    redirect('/login?error=session');
  }

  return response;
}

export type ApiErrorPayload = {
  reason?: string;
  message?: string | string[] | { reason?: string };
};

export async function apiRaw(
  path: string,
  init: ApiClientRequestInit = {},
): Promise<Response> {
  return apiFetch(path, init);
}

export async function readApiErrorPayload(
  response: Response,
): Promise<ApiErrorPayload> {
  try {
    return (await response.json()) as ApiErrorPayload;
  } catch {
    return {};
  }
}

export async function apiMutateJson<T>(
  path: string,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  body?: ApiClientRequestInit['body'],
): Promise<
  | { ok: true; data: T; status: number }
  | { ok: false; status: number; payload: ApiErrorPayload }
> {
  const response = await apiFetch(path, { method, body });
  if (response.ok) {
    if (response.status === 204) {
      return { ok: true, data: undefined as T, status: response.status };
    }
    const data = (await response.json()) as T;
    return { ok: true, data, status: response.status };
  }
  const payload = await readApiErrorPayload(response);
  return { ok: false, status: response.status, payload };
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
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
  async get<T>(
    path: string,
    init?: Omit<ApiClientRequestInit, 'body' | 'method'>,
  ) {
    const response = await apiFetch(path, { ...init, method: 'GET' });
    return parseJsonResponse<T>(response);
  },

  async post<T>(
    path: string,
    body?: ApiClientRequestInit['body'],
    init?: Omit<ApiClientRequestInit, 'body' | 'method'>,
  ) {
    const response = await apiFetch(path, { ...init, method: 'POST', body });
    return parseJsonResponse<T>(response);
  },

  async patch<T>(
    path: string,
    body?: ApiClientRequestInit['body'],
    init?: Omit<ApiClientRequestInit, 'body' | 'method'>,
  ) {
    const response = await apiFetch(path, { ...init, method: 'PATCH', body });
    return parseJsonResponse<T>(response);
  },

  async put<T>(
    path: string,
    body?: ApiClientRequestInit['body'],
    init?: Omit<ApiClientRequestInit, 'body' | 'method'>,
  ) {
    const response = await apiFetch(path, { ...init, method: 'PUT', body });
    return parseJsonResponse<T>(response);
  },

  async delete<T>(
    path: string,
    init?: Omit<ApiClientRequestInit, 'body' | 'method'>,
  ) {
    const response = await apiFetch(path, { ...init, method: 'DELETE' });
    return parseJsonResponse<T>(response);
  },
};
