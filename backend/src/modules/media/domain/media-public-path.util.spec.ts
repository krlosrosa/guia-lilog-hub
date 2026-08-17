import { resolve } from 'node:path';

import {
  assertResolvedPathWithinRoot,
  encodePublicMediaStorageKey,
  isValidPublicMediaStorageKey,
} from '~/modules/media/domain/media-public-path.util';

describe('media-public-path.util', () => {
  describe('isValidPublicMediaStorageKey', () => {
    it('accepts keys under establishments/', () => {
      expect(
        isValidPublicMediaStorageKey(
          'establishments/abc/cover/photo.jpg',
        ),
      ).toBe(true);
    });

    it('accepts keys under marketing/', () => {
      expect(
        isValidPublicMediaStorageKey('marketing/franchisee-1/post-1/var.png'),
      ).toBe(true);
    });

    it('accepts keys under cinemas/', () => {
      expect(
        isValidPublicMediaStorageKey(
          'cinemas/cinema-1/posters/poster.jpg',
        ),
      ).toBe(true);
    });

    it('rejects keys outside allowed prefixes', () => {
      expect(isValidPublicMediaStorageKey('other/abc.jpg')).toBe(false);
    });

    it('rejects path traversal segments', () => {
      expect(
        isValidPublicMediaStorageKey('establishments/../secret.jpg'),
      ).toBe(false);
    });

    it('rejects backslashes', () => {
      expect(
        isValidPublicMediaStorageKey('establishments\\abc\\cover.jpg'),
      ).toBe(false);
    });
  });

  describe('encodePublicMediaStorageKey', () => {
    it('encodes each path segment', () => {
      expect(
        encodePublicMediaStorageKey('establishments/id/cover/a b.jpg'),
      ).toBe('establishments/id/cover/a%20b.jpg');
    });
  });

  describe('assertResolvedPathWithinRoot', () => {
    it('allows paths inside the storage root', () => {
      const root = resolve('/tmp/storage');

      expect(() =>
        assertResolvedPathWithinRoot(root, resolve(root, 'establishments/a.jpg')),
      ).not.toThrow();
    });

    it('throws when resolved path escapes the storage root', () => {
      const root = resolve('/tmp/storage');

      expect(() =>
        assertResolvedPathWithinRoot(root, resolve('/etc/passwd')),
      ).toThrow('Resolved media path escapes storage root');
    });
  });
});
