import { resolve, sep } from 'node:path';

const PUBLIC_MEDIA_KEY_PREFIXES = [
  'establishments/',
  'marketing/',
  'cinemas/',
] as const;

export function isValidPublicMediaStorageKey(storageKey: string): boolean {
  const hasAllowedPrefix = PUBLIC_MEDIA_KEY_PREFIXES.some((prefix) =>
    storageKey.startsWith(prefix),
  );
  if (!hasAllowedPrefix) {
    return false;
  }

  if (storageKey.includes('..') || storageKey.includes('\\')) {
    return false;
  }

  const segments = storageKey.split('/');
  return segments.every((segment) => segment.length > 0 && segment !== '.');
}

export function assertResolvedPathWithinRoot(
  storageRoot: string,
  objectPath: string,
): void {
  const resolvedRoot = resolve(storageRoot);
  const resolvedObject = resolve(objectPath);
  const rootWithSep = resolvedRoot.endsWith(sep)
    ? resolvedRoot
    : `${resolvedRoot}${sep}`;

  if (
    resolvedObject !== resolvedRoot &&
    !resolvedObject.startsWith(rootWithSep)
  ) {
    throw new Error('Resolved media path escapes storage root');
  }
}

export function encodePublicMediaStorageKey(storageKey: string): string {
  return storageKey.split('/').map(encodeURIComponent).join('/');
}
