import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ConfigService } from '@nestjs/config';

import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_OBJECT_NOT_FOUND_REASON,
  MEDIA_TOO_LARGE_REASON,
} from '~/modules/media/domain/media-reason-codes';
import {
  MEDIA_ALLOWED_CONTENT_TYPES,
  MEDIA_MAX_FILE_SIZE_BYTES,
} from '~/modules/media/domain/media.constants';
import {
  createRandomTestBuffer,
  createTestJpegBuffer,
  createTestPngBuffer,
  createTestWebpBuffer,
  LocalMediaStorageAdapter,
} from '~/modules/media/infra/local-media-storage.adapter';

describe('LocalMediaStorageAdapter', () => {
  let tempDir: string;
  let adapter: LocalMediaStorageAdapter;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'media-storage-'));
    const configService = {
      get: (key: string, defaultValue?: string) => {
        const values: Record<string, string> = {
          STORAGE_LOCAL_PATH: tempDir,
          STORAGE_LOCAL_BASE_URL: 'http://localhost:3002',
          JWT_ACCESS_SECRET: 'test-jwt-access-secret-min-32-chars!!',
        };
        return values[key] ?? defaultValue;
      },
    } as ConfigService;

    adapter = new LocalMediaStorageAdapter(configService);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('creates a presigned upload URL with storage key and expiry', async () => {
    const storageKey = 'establishments/abc/cover/file.jpg';

    const result = await adapter.createPresignedUpload({
      storageKey,
      contentType: 'image/jpeg',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      expiresInSeconds: 900,
    });

    expect(result.storageKey).toBe(storageKey);
    expect(result.uploadUrl).toContain('/api/v1/media/upload?token=');
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('validates uploaded JPEG objects by magic bytes and size', async () => {
    const storageKey = 'establishments/abc/cover/photo.jpg';
    await adapter.writeObject(storageKey, createTestJpegBuffer());

    const result = await adapter.validateUploadedObject({
      storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: true });
  });

  it('rejects objects that exceed max size', async () => {
    const storageKey = 'establishments/abc/cover/large.jpg';
    await adapter.writeObject(
      storageKey,
      createTestJpegBuffer(MEDIA_MAX_FILE_SIZE_BYTES + 1),
    );

    const result = await adapter.validateUploadedObject({
      storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_TOO_LARGE_REASON });
  });

  it('rejects objects with invalid mime signatures', async () => {
    const storageKey = 'establishments/abc/cover/bad.bin';
    await adapter.writeObject(storageKey, createRandomTestBuffer(64));

    const result = await adapter.validateUploadedObject({
      storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_INVALID_TYPE_REASON });
  });

  it('returns MEDIA_OBJECT_NOT_FOUND when file is missing', async () => {
    const result = await adapter.validateUploadedObject({
      storageKey: 'establishments/abc/cover/missing.jpg',
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({
      valid: false,
      reason: MEDIA_OBJECT_NOT_FOUND_REASON,
    });
  });

  it('accepts PNG and WebP signatures', async () => {
    const pngKey = 'establishments/abc/gallery/a.png';
    const webpKey = 'establishments/abc/gallery/b.webp';

    await adapter.writeObject(pngKey, createTestPngBuffer());
    await adapter.writeObject(webpKey, createTestWebpBuffer());

    await expect(
      adapter.validateUploadedObject({
        storageKey: pngKey,
        allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
        maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      }),
    ).resolves.toEqual({ valid: true });

    await expect(
      adapter.validateUploadedObject({
        storageKey: webpKey,
        allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
        maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      }),
    ).resolves.toEqual({ valid: true });
  });

  it('deletes stored objects', async () => {
    const storageKey = 'establishments/abc/logo/logo.png';
    await adapter.writeObject(storageKey, createTestPngBuffer());
    await adapter.deleteObject(storageKey);

    const result = await adapter.validateUploadedObject({
      storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({
      valid: false,
      reason: MEDIA_OBJECT_NOT_FOUND_REASON,
    });
  });

  it('verifies upload tokens signed with JWT secret', async () => {
    const presign = await adapter.createPresignedUpload({
      storageKey: 'establishments/abc/gallery/x.jpg',
      contentType: 'image/jpeg',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      expiresInSeconds: 900,
    });

    const token = new URL(presign.uploadUrl).searchParams.get('token');
    expect(token).toBeTruthy();
    expect(adapter.verifyUploadToken(token!)).toMatchObject({
      storageKey: 'establishments/abc/gallery/x.jpg',
      contentType: 'image/jpeg',
    });
  });

  it('returns null public URL when storage key is null', () => {
    expect(adapter.getPublicUrl(null)).toBeNull();
  });

  it('builds a public URL for valid storage keys', () => {
    const url = adapter.getPublicUrl('establishments/abc/cover/photo.jpg');

    expect(url).toBe(
      'http://localhost:3002/api/v1/media/establishments/abc/cover/photo.jpg',
    );
  });

  it('returns null public URL for invalid storage keys', () => {
    expect(adapter.getPublicUrl('../etc/passwd')).toBeNull();
  });

  it('reads public cinema poster objects', async () => {
    const storageKey = 'cinemas/cinema-1/posters/poster.jpg';
    await adapter.writeObject(storageKey, createTestJpegBuffer());

    const result = await adapter.readPublicObject(storageKey);

    expect(result).toEqual({
      buffer: expect.any(Buffer),
      contentType: 'image/jpeg',
    });
    expect(adapter.getPublicUrl(storageKey)).toBe(
      'http://localhost:3002/api/v1/media/cinemas/cinema-1/posters/poster.jpg',
    );
  });

  it('reads public objects with detected content type', async () => {
    const storageKey = 'establishments/abc/cover/read.jpg';
    await adapter.writeObject(storageKey, createTestJpegBuffer());

    const result = await adapter.readPublicObject(storageKey);

    expect(result).toEqual({
      buffer: expect.any(Buffer),
      contentType: 'image/jpeg',
    });
  });

  it('returns null when reading invalid storage keys', async () => {
    await expect(adapter.readPublicObject('../secret.jpg')).resolves.toBeNull();
  });

  it('returns null when public object is missing', async () => {
    await expect(
      adapter.readPublicObject('establishments/abc/cover/missing.jpg'),
    ).resolves.toBeNull();
  });

  it('writes objects server-side via putObject with validation', async () => {
    const storageKey = 'marketing/franchisee-1/post-1/variation-0.png';

    const result = await adapter.putObject({
      storageKey,
      data: createTestPngBuffer(),
      contentType: 'image/png',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
    });

    expect(result).toEqual({ valid: true });
    await expect(adapter.readPublicObject(storageKey)).resolves.toMatchObject({
      contentType: 'image/png',
    });
  });

  it('rejects putObject when data exceeds max size', async () => {
    const result = await adapter.putObject({
      storageKey: 'marketing/franchisee-1/large.png',
      data: createTestPngBuffer(MEDIA_MAX_FILE_SIZE_BYTES + 1),
      contentType: 'image/png',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_TOO_LARGE_REASON });
  });
});
