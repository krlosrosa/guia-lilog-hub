import { cookies } from 'next/headers';

import { env } from '~/env';

/** Nome fixo do cookie httpOnly de sessão (documentado na techspec). */
export const ACCESS_TOKEN_COOKIE_NAME = 'access_token';

/** Gate de troca obrigatória de senha (valor `1` = pendente). */
export const MUST_CHANGE_PASSWORD_COOKIE_NAME = 'must_change_password';

/** UUID da cidade ativa (tenant) para rotas do dono de estabelecimento. */
export const CITY_CONTEXT_COOKIE_NAME = 'city_context';

const CITY_CONTEXT_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const MIN_MAX_AGE_SECONDS = 5 * 60;
const MAX_MAX_AGE_SECONDS = 12 * 60 * 60;
const FALLBACK_MAX_AGE_SECONDS = 60 * 60;

export type CookieWriter = {
  set: (
    name: string,
    value: string,
    options: {
      httpOnly?: boolean;
      secure?: boolean;
      sameSite?: 'lax' | 'strict' | 'none';
      maxAge?: number;
      path?: string;
      domain?: string;
    },
  ) => void;
  delete: (name: string) => void;
};

export function getSessionCookieDomain(): string | undefined {
  return env.SESSION_COOKIE_DOMAIN;
}

export function buildSharedCookieOptions(maxAge: number) {
  const options = {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    secure: isSecureCookieEnvironment(),
    path: '/',
    maxAge,
  };

  const domain = getSessionCookieDomain();
  if (!domain) {
    return options;
  }

  return { ...options, domain };
}

export function readJwtExpSeconds(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  try {
    const payloadJson = Buffer.from(
      parts[1].replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    const payload = JSON.parse(payloadJson) as { exp?: unknown };
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

export function computeAccessTokenMaxAge(token: string): number {
  const exp = readJwtExpSeconds(token);
  if (exp == null) {
    return FALLBACK_MAX_AGE_SECONDS;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const remaining = exp - nowSeconds;
  if (remaining <= 0) {
    return MIN_MAX_AGE_SECONDS;
  }

  return Math.min(
    MAX_MAX_AGE_SECONDS,
    Math.max(MIN_MAX_AGE_SECONDS, remaining),
  );
}

export function isSecureCookieEnvironment(): boolean {
  return env.NODE_ENV === 'production';
}

export function buildAccessTokenCookieOptions(token: string) {
  return buildSharedCookieOptions(computeAccessTokenMaxAge(token));
}

export function setAccessTokenCookie(
  writer: CookieWriter,
  accessToken: string,
): void {
  writer.set(
    ACCESS_TOKEN_COOKIE_NAME,
    accessToken,
    buildAccessTokenCookieOptions(accessToken),
  );
}

export function clearAccessTokenCookie(writer: CookieWriter): void {
  writer.delete(ACCESS_TOKEN_COOKIE_NAME);
}

export async function getAccessTokenFromCookies(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE_NAME)?.value;
}

export async function clearSessionCookies(): Promise<void> {
  const store = await cookies();
  clearAccessTokenCookie(store);
  clearMustChangePasswordCookie(store);
}

function mustChangePasswordCookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    secure: isSecureCookieEnvironment(),
    path: '/',
    maxAge: MAX_MAX_AGE_SECONDS,
  };
}

export function setMustChangePasswordCookie(
  writer: CookieWriter,
  required: boolean,
): void {
  if (required) {
    writer.set(
      MUST_CHANGE_PASSWORD_COOKIE_NAME,
      '1',
      mustChangePasswordCookieOptions(),
    );
  } else {
    clearMustChangePasswordCookie(writer);
  }
}

export function clearMustChangePasswordCookie(writer: CookieWriter): void {
  writer.delete(MUST_CHANGE_PASSWORD_COOKIE_NAME);
}

export async function getMustChangePasswordFromCookies(): Promise<boolean> {
  const store = await cookies();
  return store.get(MUST_CHANGE_PASSWORD_COOKIE_NAME)?.value === '1';
}

function cityContextCookieOptions() {
  return buildSharedCookieOptions(CITY_CONTEXT_MAX_AGE_SECONDS);
}

export function setCityContextCookie(
  writer: CookieWriter,
  cityId: string,
): void {
  writer.set(CITY_CONTEXT_COOKIE_NAME, cityId, cityContextCookieOptions());
}

export function clearCityContextCookie(writer: CookieWriter): void {
  writer.delete(CITY_CONTEXT_COOKIE_NAME);
}

export async function getCityContextFromCookies(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(CITY_CONTEXT_COOKIE_NAME)?.value;
}
