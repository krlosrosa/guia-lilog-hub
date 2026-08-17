import 'server-only';

import { env } from '~/env';
import { fetchPublicCities, normalizeHostname } from '~/lib/city-context';

const LOCALHOST_DEV_HOST_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.localhost$/;

type ParsedOrigin = {
  hostname: string;
  origin: string;
};

function parseOrigin(candidate: string): ParsedOrigin | null {
  try {
    const url = new URL(candidate);
    return { hostname: normalizeHostname(url.hostname), origin: url.origin };
  } catch {
    return null;
  }
}

function isLocalhostDevHostname(hostname: string): boolean {
  return env.NODE_ENV !== 'production' && LOCALHOST_DEV_HOST_RE.test(hostname);
}

function isAppPublicHostname(hostname: string): boolean {
  return parseOrigin(env.APP_PUBLIC_ORIGIN)?.hostname === hostname;
}

async function isActiveCityHostname(hostname: string): Promise<boolean> {
  const cities = await fetchPublicCities();
  return cities.some(
    (city) =>
      city.hostname != null && normalizeHostname(city.hostname) === hostname,
  );
}

export async function isAllowedReturnOrigin(origin: string): Promise<boolean> {
  const parsed = parseOrigin(origin);
  if (!parsed) {
    return false;
  }

  if (
    isAppPublicHostname(parsed.hostname) ||
    isLocalhostDevHostname(parsed.hostname)
  ) {
    return true;
  }

  return isActiveCityHostname(parsed.hostname);
}

export async function resolveReturnOrigin(
  candidate: string | undefined,
  fallback: string,
): Promise<string> {
  if (!candidate) {
    return fallback;
  }

  const parsed = parseOrigin(candidate);
  if (!parsed || !(await isAllowedReturnOrigin(candidate))) {
    return fallback;
  }

  // Return the normalized origin so no path or credentials from the candidate survive.
  return parsed.origin;
}
