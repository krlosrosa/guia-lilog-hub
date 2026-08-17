const ADOROCINEMA_HOST_PATTERN = /(^|\.)adorocinema\.com$/i;
const THEATER_PATH_PATTERN = /\/programacao\/cinema-([A-Za-z0-9]+)\/?/i;

export type AdorocinemaTheaterUrlFailureReason =
  | 'URL_INVALID'
  | 'NOT_ADOROCINEMA';

export type ParseAdorocinemaTheaterUrlResult =
  | { ok: true; theaterCode: string; canonicalUrl: string }
  | { ok: false; reason: AdorocinemaTheaterUrlFailureReason };

function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^www\./, '');
}

export function parseAdorocinemaTheaterUrl(
  url: string,
): ParseAdorocinemaTheaterUrlResult {
  let parsed: URL;

  try {
    parsed = new URL(url.trim());
  } catch {
    return { ok: false, reason: 'URL_INVALID' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'URL_INVALID' };
  }

  const hostname = normalizeHostname(parsed.hostname);
  if (!ADOROCINEMA_HOST_PATTERN.test(hostname)) {
    return { ok: false, reason: 'NOT_ADOROCINEMA' };
  }

  const match = parsed.pathname.match(THEATER_PATH_PATTERN);
  const theaterCode = match?.[1]?.toUpperCase();
  if (!theaterCode) {
    return { ok: false, reason: 'URL_INVALID' };
  }

  return {
    ok: true,
    theaterCode,
    canonicalUrl: `https://www.adorocinema.com/programacao/cinema-${theaterCode}/`,
  };
}

export function isAdorocinemaProgrammingUrl(url: string): boolean {
  return parseAdorocinemaTheaterUrl(url).ok;
}
