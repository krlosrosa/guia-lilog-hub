import {
  DeleteObjectCommand,
  GetObjectCommand,
  type GetObjectCommandOutput,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';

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
} from '~/modules/media/infra/local-media-storage.adapter';
import { S3MediaStorageAdapter } from '~/modules/media/infra/s3-media-storage.adapter';

const CONFIG_VALUES: Record<string, string> = {
  R2_ACCOUNT_ID: 'acct123',
  R2_BUCKET: 'guia-media',
  STORAGE_PUBLIC_BASE_URL: 'https://cdn.example.com',
  R2_ACCESS_KEY_ID: 'test-access-key',
  R2_SECRET_ACCESS_KEY: 'test-secret-key',
};

const configService = {
  getOrThrow: (key: string): string => {
    const value = CONFIG_VALUES[key];
    if (value === undefined) {
      throw new Error(`Missing config: ${key}`);
    }
    return value;
  },
  get: (key: string, defaultValue?: string): string | undefined =>
    CONFIG_VALUES[key] ?? defaultValue,
} as unknown as ConfigService;

function objectBody(buffer: Buffer): GetObjectCommandOutput['Body'] {
  return {
    transformToByteArray: async () => new Uint8Array(buffer),
  } as unknown as GetObjectCommandOutput['Body'];
}

function notFoundError(): Error {
  return Object.assign(new Error('NotFound'), {
    name: 'NotFound',
    $metadata: { httpStatusCode: 404 },
  });
}

const s3Mock = mockClient(S3Client);

describe('S3MediaStorageAdapter', () => {
  let adapter: S3MediaStorageAdapter;

  beforeEach(() => {
    s3Mock.reset();
    adapter = new S3MediaStorageAdapter(configService);
  });

  it('creates a presigned PUT URL bound to bucket, key and signature', async () => {
    const storageKey = 'establishments/abc/cover/file.jpg';

    const result = await adapter.createPresignedUpload({
      storageKey,
      contentType: 'image/jpeg',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      expiresInSeconds: 900,
    });

    expect(result.storageKey).toBe(storageKey);
    expect(result.uploadUrl).toContain('guia-media');
    expect(result.uploadUrl).toContain('establishments/abc/cover/file.jpg');
    expect(result.uploadUrl).toContain('X-Amz-Signature');
    expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('validates an uploaded JPEG by size and magic bytes', async () => {
    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 128 });
    s3Mock.on(GetObjectCommand).resolves({ Body: objectBody(createTestJpegBuffer()) });

    const result = await adapter.validateUploadedObject({
      storageKey: 'establishments/abc/cover/photo.jpg',
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: true });
  });

  it('rejects objects that exceed max size without fetching bytes', async () => {
    s3Mock
      .on(HeadObjectCommand)
      .resolves({ ContentLength: MEDIA_MAX_FILE_SIZE_BYTES + 1 });

    const result = await adapter.validateUploadedObject({
      storageKey: 'establishments/abc/cover/large.jpg',
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_TOO_LARGE_REASON });
    expect(s3Mock.commandCalls(GetObjectCommand)).toHaveLength(0);
  });

  it('rejects objects with an unsupported mime signature', async () => {
    s3Mock.on(HeadObjectCommand).resolves({ ContentLength: 64 });
    s3Mock.on(GetObjectCommand).resolves({ Body: objectBody(createRandomTestBuffer(64)) });

    const result = await adapter.validateUploadedObject({
      storageKey: 'establishments/abc/cover/bad.bin',
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_INVALID_TYPE_REASON });
  });

  it('returns MEDIA_OBJECT_NOT_FOUND when the head request 404s', async () => {
    s3Mock.on(HeadObjectCommand).rejects(notFoundError());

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

  it('builds a public URL under the R2 custom domain for valid keys', () => {
    expect(adapter.getPublicUrl('establishments/abc/cover/photo.jpg')).toBe(
      'https://cdn.example.com/establishments/abc/cover/photo.jpg',
    );
  });

  it('returns null public URL for null or invalid keys', () => {
    expect(adapter.getPublicUrl(null)).toBeNull();
    expect(adapter.getPublicUrl('../etc/passwd')).toBeNull();
  });

  it('writes objects server-side via putObject after validation', async () => {
    s3Mock.on(PutObjectCommand).resolves({});

    const result = await adapter.putObject({
      storageKey: 'marketing/franchisee-1/post-1/variation-0.png',
      data: createTestPngBuffer(),
      contentType: 'image/png',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
    });

    expect(result).toEqual({ valid: true });
    const calls = s3Mock.commandCalls(PutObjectCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input).toMatchObject({
      Bucket: 'guia-media',
      Key: 'marketing/franchisee-1/post-1/variation-0.png',
      ContentType: 'image/png',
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
    expect(s3Mock.commandCalls(PutObjectCommand)).toHaveLength(0);
  });

  it('rejects putObject when data has an invalid mime signature', async () => {
    const result = await adapter.putObject({
      storageKey: 'marketing/franchisee-1/bad.png',
      data: createRandomTestBuffer(64),
      contentType: 'image/png',
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
    });

    expect(result).toEqual({ valid: false, reason: MEDIA_INVALID_TYPE_REASON });
    expect(s3Mock.commandCalls(PutObjectCommand)).toHaveLength(0);
  });

  it('swallows delete errors (best-effort)', async () => {
    s3Mock.on(DeleteObjectCommand).rejects(new Error('boom'));

    await expect(
      adapter.deleteObject('establishments/abc/logo/logo.png'),
    ).resolves.toBeUndefined();
  });

  it('reads a public object and detects its content type', async () => {
    s3Mock.on(GetObjectCommand).resolves({ Body: objectBody(createTestJpegBuffer()) });

    const result = await adapter.readPublicObject(
      'cinemas/cinema-1/posters/poster.jpg',
    );

    expect(result).toEqual({
      buffer: expect.any(Buffer),
      contentType: 'image/jpeg',
    });
  });

  it('returns null when reading an invalid storage key', async () => {
    await expect(adapter.readPublicObject('../secret.jpg')).resolves.toBeNull();
    expect(s3Mock.commandCalls(GetObjectCommand)).toHaveLength(0);
  });

  it('returns null when the public object is missing', async () => {
    s3Mock.on(GetObjectCommand).rejects(notFoundError());

    await expect(
      adapter.readPublicObject('establishments/abc/cover/missing.jpg'),
    ).resolves.toBeNull();
  });
});
