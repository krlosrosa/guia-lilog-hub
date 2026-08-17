import type { CheckoutCallbackInput } from '~/modules/billing/application/gateways/providers/asaas.types';

const CHECKOUT_RETURN_BASE_PATH = '/assinaturas/checkout';
const SESSION_QUERY_PARAM = 'session';
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1']);
const DEV_TLD_SUFFIXES: readonly string[] = ['.local', '.localhost', '.test'];

export interface CheckoutCallbackCity {
  slug: string;
  hostname: string | null;
}

export interface BuildCheckoutCallbackUrlsInput {
  city: CheckoutCallbackCity;
  baseDomain: string;
  sessionId: string;
}

/**
 * Builds the three return URLs from values that only the database and the
 * configuration can supply: the city `hostname`/`slug` of `geo.cities` plus
 * `APP_PUBLIC_BASE_DOMAIN`. The `Host` header is deliberately not an input —
 * trusting it is the same vector fixed in task 012, and here it would let a
 * caller point the Asaas callback at a host of their choosing.
 */
export function buildCheckoutCallbackUrls(
  input: BuildCheckoutCallbackUrlsInput,
): Required<CheckoutCallbackInput> {
  const normalizedBaseDomain = stripSlashes(input.baseDomain);
  const basePort = extractPort(normalizedBaseDomain);
  const baseHost = stripPort(normalizedBaseDomain);
  const rawHost = resolveHostWithoutPort(input.city, baseHost);
  const scheme = resolveScheme(rawHost);
  const host =
    scheme === 'http' && basePort ? `${rawHost}:${basePort}` : rawHost;
  const origin = `${scheme}://${host}`;

  return {
    successUrl: buildReturnUrl(origin, 'sucesso', input.sessionId),
    cancelUrl: buildReturnUrl(origin, 'cancelado', input.sessionId),
    expiredUrl: buildReturnUrl(origin, 'expirado', input.sessionId),
  };
}

function resolveHostWithoutPort(
  city: CheckoutCallbackCity,
  baseHost: string,
): string {
  const hostname = city.hostname?.trim();

  if (hostname) {
    return stripPort(hostname.toLowerCase());
  }

  return `${city.slug}.${baseHost}`.toLowerCase();
}

/**
 * Public hosts use HTTPS. Dev-only hosts (loopback and reserved TLDs such as
 * `.local`) stay on HTTP because the local Next server has no certificate.
 */
function resolveScheme(host: string): string {
  return isLocalDevHost(host) ? 'http' : 'https';
}

function isLocalDevHost(host: string): boolean {
  const hostWithoutPort = stripPort(host);

  if (LOOPBACK_HOSTS.has(hostWithoutPort)) {
    return true;
  }

  return DEV_TLD_SUFFIXES.some((suffix) => hostWithoutPort.endsWith(suffix));
}

function stripSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, '');
}

function extractPort(value: string): string | undefined {
  const colonIndex = value.lastIndexOf(':');

  if (colonIndex <= 0) {
    return undefined;
  }

  const port = value.slice(colonIndex + 1);

  if (!/^\d+$/.test(port)) {
    return undefined;
  }

  return port;
}

function stripPort(value: string): string {
  const colonIndex = value.lastIndexOf(':');

  if (colonIndex <= 0) {
    return value;
  }

  const port = value.slice(colonIndex + 1);

  if (!/^\d+$/.test(port)) {
    return value;
  }

  return value.slice(0, colonIndex);
}

function buildReturnUrl(
  origin: string,
  outcome: string,
  sessionId: string,
): string {
  const url = new URL(`${CHECKOUT_RETURN_BASE_PATH}/${outcome}`, origin);
  url.searchParams.set(SESSION_QUERY_PARAM, sessionId);

  return url.toString();
}
