export const MEDIA_ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type MediaContentType = (typeof MEDIA_ALLOWED_CONTENT_TYPES)[number];

export const MEDIA_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MEDIA_GALLERY_MAX_PHOTOS = 10;

export type MediaUploadKind = 'cover' | 'logo' | 'gallery';

export type MediaValidationError =
  | 'MEDIA_INVALID_TYPE'
  | 'MEDIA_TOO_LARGE'
  | 'MEDIA_EMPTY';

const EXTENSION_BY_TYPE: Record<MediaContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function isAllowedMediaContentType(
  contentType: string,
): contentType is MediaContentType {
  return (MEDIA_ALLOWED_CONTENT_TYPES as readonly string[]).includes(contentType);
}

export function validateMediaFile(file: File): MediaValidationError | null {
  if (file.size === 0) {
    return 'MEDIA_EMPTY';
  }

  if (file.size > MEDIA_MAX_FILE_SIZE_BYTES) {
    return 'MEDIA_TOO_LARGE';
  }

  if (!isAllowedMediaContentType(file.type)) {
    return 'MEDIA_INVALID_TYPE';
  }

  return null;
}

export function mediaValidationErrorMessage(
  error: MediaValidationError,
): string {
  switch (error) {
    case 'MEDIA_INVALID_TYPE':
      return 'Use JPEG, PNG ou WebP.';
    case 'MEDIA_TOO_LARGE':
      return 'A imagem deve ter no máximo 5 MB.';
    case 'MEDIA_EMPTY':
      return 'Selecione um arquivo de imagem.';
  }
}

export function extensionForContentType(contentType: MediaContentType): string {
  return EXTENSION_BY_TYPE[contentType];
}

export function storageKeyBasename(storageKey: string): string {
  const parts = storageKey.split('/');
  return parts[parts.length - 1] ?? storageKey;
}
