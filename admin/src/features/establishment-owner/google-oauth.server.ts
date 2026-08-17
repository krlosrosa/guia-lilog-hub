import 'server-only';

import type { NextRequest } from 'next/server';

import { env } from '~/env';
import { extractApiReason } from '~/lib/api-error';
import { readApiErrorPayload } from '~/lib/api-client';
import {
  buildOwnerLoginErrorPath,
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  resolveOwnerPostLoginRedirect,
  type OwnerPostLoginRoute,
} from '~/features/establishment-owner/google-oauth-redirect';
import { OAUTH_STATE_MAX_AGE_SECONDS } from '~/features/establishment-owner/oauth-state';
import { buildSharedCookieOptions } from '~/lib/session-cookies';

export const GOOGLE_OAUTH_STATE_COOKIE = 'google_oauth_state';
export const MOCK_GOOGLE_CODE = 'mock-google-code';
export const MOCK_GOOGLE_ID_TOKEN = 'fixture-id-token';

type GoogleTokenResponse = {
  id_token?: string;
  access_token?: string;
};

type GoogleLoginSuccessBody = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    role: string;
  };
};

type EstablishmentOwnerMeBody = {
  profileComplete: boolean;
};

type EstablishmentsListBody = {
  data?: unknown[];
  meta?: { total?: number };
  total?: number;
};

export function isE2EMockGoogleEnabled(): boolean {
  return env.E2E_MOCK_GOOGLE === 'true';
}

/** Canonical callback URI registered in Google Cloud Console (single host per environment). */
export function getGoogleOAuthRedirectUri(): string {
  return (
    env.GOOGLE_OAUTH_REDIRECT_URI ??
    `${env.APP_PUBLIC_ORIGIN}/api/auth/google/callback`
  );
}

export function buildGoogleAuthorizationUrl(signedState: string): string {
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error('GOOGLE_CLIENT_ID is not configured');
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleOAuthRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state: signedState,
    prompt: 'select_account',
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function buildMockCallbackUrl(signedState: string, origin: string): string {
  const params = new URLSearchParams({
    code: MOCK_GOOGLE_CODE,
    state: signedState,
  });
  const base = origin.endsWith('/') ? origin.slice(0, -1) : origin;
  return `${base}/api/auth/google/callback?${params.toString()}`;
}

export function oauthStateCookieOptions() {
  return buildSharedCookieOptions(OAUTH_STATE_MAX_AGE_SECONDS);
}

export function buildAbsoluteRedirectUrl(origin: string, path: string): URL {
  return new URL(path, origin);
}

/** Prefer the incoming Host header so subdomains survive dev/proxy URL normalization. */
export function resolveRequestOrigin(request: NextRequest): string {
  const host =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) {
    return request.nextUrl.origin;
  }

  const protocol =
    request.headers.get('x-forwarded-proto') ??
    request.nextUrl.protocol.replace(/:$/, '');
  return `${protocol}://${host}`;
}

export async function exchangeGoogleCodeForIdToken(
  code: string,
): Promise<string | null> {
  if (isE2EMockGoogleEnabled() && code === MOCK_GOOGLE_CODE) {
    return MOCK_GOOGLE_ID_TOKEN;
  }

  const clientId = env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return null;
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: getGoogleOAuthRedirectUri(),
    grant_type: 'authorization_code',
  });

  let response: Response;
  try {
    response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      cache: 'no-store',
    });
  } catch {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as GoogleTokenResponse;
  return payload.id_token ?? null;
}

function resolveBackendUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${env.BACKEND_BASE_URL}${normalized}`;
}

export async function postGoogleLoginToBackend(
  idToken: string,
): Promise<
  | { ok: true; accessToken: string }
  | { ok: false; reason: string; status: number; email?: string }
> {
  let response: Response;
  try {
    response = await fetch(resolveBackendUrl('/v1/auth/google'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, reason: 'BACKEND_UNAVAILABLE', status: 503 };
  }

  if (!response.ok) {
    const payload = await readApiErrorPayload(response);
    const reason = extractApiReason(payload) ?? 'INVALID_CREDENTIALS';
    return { ok: false, reason, status: response.status };
  }

  const body = (await response.json()) as GoogleLoginSuccessBody;
  return { ok: true, accessToken: body.accessToken };
}

export async function fetchOwnerPostLoginRoute(
  accessToken: string,
  cityId: string,
): Promise<OwnerPostLoginRoute> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'X-City-Context': cityId,
  };

  let profileComplete = false;
  let establishmentsTotal = 0;

  try {
    const profileResponse = await fetch(
      resolveBackendUrl('/v1/establishment-owner/me'),
      { headers, cache: 'no-store' },
    );
    if (profileResponse.ok) {
      const profile = (await profileResponse.json()) as EstablishmentOwnerMeBody;
      profileComplete = profile.profileComplete;
    }
  } catch {
    return '/completar-perfil';
  }

  try {
    const listResponse = await fetch(
      resolveBackendUrl('/v1/establishments?limit=1'),
      { headers, cache: 'no-store' },
    );
    if (listResponse.ok) {
      const list = (await listResponse.json()) as EstablishmentsListBody;
      establishmentsTotal =
        list.meta?.total ??
        list.total ??
        (Array.isArray(list.data) ? list.data.length : 0);
    }
  } catch {
    establishmentsTotal = 0;
  }

  return resolveOwnerPostLoginRedirect(
    { profileComplete },
    { total: establishmentsTotal },
  );
}

export function mapGoogleLoginFailureToPath(
  reason: string,
  status: number,
  email?: string,
): string {
  if (
    status === 409 &&
    reason === ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON
  ) {
    return buildOwnerLoginErrorPath(email);
  }
  return '/entrar?error=login';
}
