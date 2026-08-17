export const MEDIA_MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
export const MEDIA_GALLERY_MAX_PHOTOS = 10;
export const MEDIA_PRESIGN_EXPIRY_SECONDS = 900;

export const MEDIA_ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type MediaContentType = (typeof MEDIA_ALLOWED_CONTENT_TYPES)[number];

export type MediaUploadKind = 'cover' | 'logo' | 'gallery';
