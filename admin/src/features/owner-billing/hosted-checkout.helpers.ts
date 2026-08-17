export const INVALID_CHECKOUT_REDIRECT_URL_REASON =
  'INVALID_CHECKOUT_REDIRECT_URL' as const;

/** Hostnames permitted for hosted checkout redirects (techspec §Callback e retorno). */
const ALLOWED_CHECKOUT_HOSTS = new Set(['asaas.com', 'sandbox.asaas.com']);

export class InvalidCheckoutRedirectUrlError extends Error {
  readonly reason = INVALID_CHECKOUT_REDIRECT_URL_REASON;

  constructor(message = 'Checkout redirect URL rejected by allowlist.') {
    super(message);
    this.name = 'InvalidCheckoutRedirectUrlError';
  }
}

/**
 * Validates `checkoutUrl` with `new URL()` and exact hostname allowlist — never
 * prefix/substring matching, which would be bypassable.
 */
export function parseAllowedCheckoutRedirectUrl(checkoutUrl: string): URL {
  let parsed: URL;

  try {
    parsed = new URL(checkoutUrl);
  } catch {
    throw new InvalidCheckoutRedirectUrlError();
  }

  if (parsed.protocol !== 'https:') {
    throw new InvalidCheckoutRedirectUrlError();
  }

  const host = parsed.hostname.toLowerCase();

  if (!ALLOWED_CHECKOUT_HOSTS.has(host)) {
    throw new InvalidCheckoutRedirectUrlError();
  }

  return parsed;
}
