const LOCALHOST_DEV_HOST_RE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.localhost$/;

export function extractSlugFromLocalhostHostname(
  hostname: string,
): string | null {
  const normalized = hostname.split(':')[0]?.trim().toLowerCase() ?? '';
  const match = LOCALHOST_DEV_HOST_RE.exec(normalized);
  return match?.[1] ?? null;
}

export function allowsLocalhostSlugFallback(): boolean {
  const nodeEnv = process.env.NODE_ENV ?? 'dev';
  return nodeEnv !== 'prod';
}
