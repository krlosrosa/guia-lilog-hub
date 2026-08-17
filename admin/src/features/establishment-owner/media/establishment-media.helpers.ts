const MEDIA_PATH_PREFIX = '/api/v1/media/';

function publicMediaBaseUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL?.trim();
  if (!configured) {
    return null;
  }

  return configured.replace(/\/$/, '');
}

export function resolveEstablishmentMediaPublicUrl(
  storageKey: string | null | undefined,
): string | null {
  if (!storageKey?.trim()) {
    return null;
  }

  const encoded = storageKey
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  const publicBase = publicMediaBaseUrl();
  if (publicBase) {
    return `${publicBase}/${encoded}`;
  }

  return `${MEDIA_PATH_PREFIX}${encoded}`;
}
