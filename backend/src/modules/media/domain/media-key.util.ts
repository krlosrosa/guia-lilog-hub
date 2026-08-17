import { randomUUID } from 'node:crypto';

import {
  MEDIA_ALLOWED_CONTENT_TYPES,
  type MediaContentType,
  type MediaUploadKind,
} from '~/modules/media/domain/media.constants';

const CONTENT_TYPE_EXTENSION: Record<MediaContentType, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function isAllowedMediaContentType(
  contentType: string,
): contentType is MediaContentType {
  return (MEDIA_ALLOWED_CONTENT_TYPES as readonly string[]).includes(
    contentType,
  );
}

export function buildMediaStorageKey(
  establishmentId: string,
  kind: MediaUploadKind,
  contentType: MediaContentType,
): string {
  const extension = CONTENT_TYPE_EXTENSION[contentType];
  return `establishments/${establishmentId}/${kind}/${randomUUID()}${extension}`;
}

export function isStorageKeyForEstablishment(
  storageKey: string,
  establishmentId: string,
): boolean {
  const prefix = `establishments/${establishmentId}/`;
  return storageKey.startsWith(prefix);
}
