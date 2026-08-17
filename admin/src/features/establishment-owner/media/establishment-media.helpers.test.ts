import { describe, expect, it } from 'vitest';

import { resolveEstablishmentMediaPublicUrl } from './establishment-media.helpers';

describe('resolveEstablishmentMediaPublicUrl', () => {
  it('returns null for empty keys', () => {
    expect(resolveEstablishmentMediaPublicUrl(null)).toBeNull();
    expect(resolveEstablishmentMediaPublicUrl('')).toBeNull();
    expect(resolveEstablishmentMediaPublicUrl('   ')).toBeNull();
  });

  it('builds a relative public media URL with encoded segments', () => {
    expect(
      resolveEstablishmentMediaPublicUrl(
        'establishments/id/gallery/photo name.webp',
      ),
    ).toBe('/api/v1/media/establishments/id/gallery/photo%20name.webp');
  });

  it('uses NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL when configured', () => {
    const previous = process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL;
    process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL =
      'https://cdn.example.com/';

    try {
      expect(
        resolveEstablishmentMediaPublicUrl('establishments/id/logo/a.png'),
      ).toBe('https://cdn.example.com/establishments/id/logo/a.png');
    } finally {
      process.env.NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL = previous;
    }
  });
});
