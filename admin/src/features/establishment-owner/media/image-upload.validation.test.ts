import { describe, expect, it } from 'vitest';

import {
  isAllowedMediaContentType,
  mediaValidationErrorMessage,
  storageKeyBasename,
  validateMediaFile,
} from './image-upload.validation';

describe('image-upload.validation', () => {
  it('accepts allowed image mime types', () => {
    expect(isAllowedMediaContentType('image/jpeg')).toBe(true);
    expect(isAllowedMediaContentType('image/png')).toBe(true);
    expect(isAllowedMediaContentType('image/webp')).toBe(true);
    expect(isAllowedMediaContentType('image/gif')).toBe(false);
  });

  it('rejects oversize files', () => {
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });

    expect(validateMediaFile(file)).toBe('MEDIA_TOO_LARGE');
    expect(mediaValidationErrorMessage('MEDIA_TOO_LARGE')).toMatch(/5 MB/);
  });

  it('rejects unsupported mime types', () => {
    const file = new File(['x'], 'doc.pdf', { type: 'application/pdf' });
    expect(validateMediaFile(file)).toBe('MEDIA_INVALID_TYPE');
  });

  it('extracts basename from storage key', () => {
    expect(storageKeyBasename('establishments/id/gallery/photo.webp')).toBe(
      'photo.webp',
    );
  });
});
