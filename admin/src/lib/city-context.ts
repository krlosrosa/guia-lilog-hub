import 'server-only';

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { env } from '~/env';
import {
  CITY_CONTEXT_COOKIE_NAME,
  type CookieWriter,
  buildSharedCookieOptions,
  getCityContextFromCookies,
  setCityContextCookie,
} from '~/lib/session-cookies';

export type PublicCity = {
  id: string;
  name: string;
  stateCode: string;
  slug: string;
  hostname: string | null;
};

type CityByHostnameResponse = {
  city: PublicCity;
};

type PublicCitiesResponse = {
  data: PublicCity[];
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeHostname(host: string): string {
  return host.split(':')[0]?.trim().toLowerCase() ?? '';
}

export function isValidCityContextId(value: string | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

function resolveBackendUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${env.BACKEND_BASE_URL}${normalized}`;
}

async function fetchPublicJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(resolveBackendUrl(path), {
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchCityByHostname(
  hostname: string,
): Promise<PublicCity | null> {
  const normalized = normalizeHostname(hostname);
  if (!normalized) {
    return null;
  }

  const payload = await fetchPublicJson<CityByHostnameResponse>(
    `/v1/cities/by-hostname/${encodeURIComponent(normalized)}`,
  );
  return payload?.city ?? null;
}

export async function fetchPublicCities(): Promise<PublicCity[]> {
  const payload = await fetchPublicJson<PublicCitiesResponse>(
    '/v1/cities/public',
  );
  return payload?.data ?? [];
}

export async function resolveCityFromRequestHost(
  host: string | null,
): Promise<PublicCity | null> {
  if (!host) {
    return null;
  }
  return fetchCityByHostname(host);
}

export function setCityContextOnResponse(
  response: NextResponse,
  cityId: string,
): void {
  response.cookies.set(
    CITY_CONTEXT_COOKIE_NAME,
    cityId,
    buildSharedCookieOptions(30 * 24 * 60 * 60),
  );
}

export async function ensureCityContextCookie(
  writer: CookieWriter,
  cityId: string,
): Promise<void> {
  setCityContextCookie(writer, cityId);
}

export async function getResolvedCityContextId(): Promise<string | undefined> {
  const existing = await getCityContextFromCookies();
  if (isValidCityContextId(existing)) {
    return existing;
  }
  return undefined;
}

export const OWNER_CITY_CONTEXT_PATH_PREFIXES = [
  '/entrar',
  '/selecionar-cidade',
  '/completar-perfil',
  '/onboarding',
  '/estabelecimentos',
] as const;

export function shouldResolveCityContext(pathname: string): boolean {
  return OWNER_CITY_CONTEXT_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const OWNER_PROTECTED_PATH_PREFIXES = [
  '/completar-perfil',
  '/onboarding',
  '/estabelecimentos',
] as const;

export function isOwnerProtectedPath(pathname: string): boolean {
  return OWNER_PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function ownerLoginPath(): '/entrar' {
  return '/entrar';
}

export async function applyCityContextFromHostname(
  request: NextRequest,
  response: NextResponse,
): Promise<NextResponse> {
  const host = request.headers.get('host');
  const city = await resolveCityFromRequestHost(host);
  if (city) {
    setCityContextOnResponse(response, city.id);
  }
  return response;
}
