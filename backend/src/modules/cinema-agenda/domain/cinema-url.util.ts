const MAX_COLLECTION_URL_LENGTH = 2048;

export function normalizeHttpUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_COLLECTION_URL_LENGTH) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    return parsed.href;
  } catch {
    return null;
  }
}

export function isValidCollectionUrl(url: string): boolean {
  if (url.length > MAX_COLLECTION_URL_LENGTH) {
    return false;
  }

  try {
    const parsed = new URL(url);

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    if (parsed.username || parsed.password) {
      return false;
    }

    return parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isValidTicketUrl(url: string): boolean {
  return normalizeHttpUrl(url) !== null;
}
