import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { detectMediaContentType } from '~/modules/media/domain/media-mime.util';
import {
  assertResolvedPathWithinRoot,
  encodePublicMediaStorageKey,
  isValidPublicMediaStorageKey,
} from '~/modules/media/domain/media-public-path.util';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_OBJECT_NOT_FOUND_REASON,
  MEDIA_TOO_LARGE_REASON,
} from '~/modules/media/domain/media-reason-codes';
import {
  MediaStoragePort,
  type PresignedUploadResult,
  type ValidateUploadedObjectResult,
} from '~/modules/media/domain/media-storage.port';

interface UploadTokenPayload {
  storageKey: string;
  contentType: string;
  maxSizeBytes: number;
  expiresAt: number;
}

@Injectable()
export class LocalMediaStorageAdapter extends MediaStoragePort {
  private readonly storageRoot: string;
  private readonly baseUrl: string;
  private readonly signingSecret: string;

  constructor(private readonly configService: ConfigService) {
    super();
    this.storageRoot = resolve(
      process.cwd(),
      this.configService.get<string>('STORAGE_LOCAL_PATH', './storage'),
    );
    this.baseUrl = this.configService.get<string>(
      'STORAGE_LOCAL_BASE_URL',
      'http://localhost:3002',
    );
    this.signingSecret = this.configService.get<string>(
      'JWT_ACCESS_SECRET',
      '',
    );
  }

  async createPresignedUpload(input: {
    storageKey: string;
    contentType: string;
    maxSizeBytes: number;
    expiresInSeconds: number;
  }): Promise<PresignedUploadResult> {
    const expiresAt = Date.now() + input.expiresInSeconds * 1000;
    const token = this.signUploadToken({
      storageKey: input.storageKey,
      contentType: input.contentType,
      maxSizeBytes: input.maxSizeBytes,
      expiresAt,
    });

    await mkdir(dirname(this.resolveObjectPath(input.storageKey)), {
      recursive: true,
    });

    return {
      uploadUrl: `${this.baseUrl}/api/v1/media/upload?token=${encodeURIComponent(token)}`,
      storageKey: input.storageKey,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  async validateUploadedObject(input: {
    storageKey: string;
    allowedContentTypes: readonly string[];
    maxSizeBytes: number;
  }): Promise<ValidateUploadedObjectResult> {
    const objectPath = this.resolveObjectPath(input.storageKey);

    let fileStat;
    try {
      fileStat = await stat(objectPath);
    } catch {
      return { valid: false, reason: MEDIA_OBJECT_NOT_FOUND_REASON };
    }

    if (fileStat.size > input.maxSizeBytes) {
      return { valid: false, reason: MEDIA_TOO_LARGE_REASON };
    }

    const buffer = await readFile(objectPath);
    const detectedType = detectMediaContentType(buffer);

    if (
      detectedType === null ||
      !input.allowedContentTypes.includes(detectedType)
    ) {
      return { valid: false, reason: MEDIA_INVALID_TYPE_REASON };
    }

    return { valid: true };
  }

  async deleteObject(storageKey: string): Promise<void> {
    const objectPath = this.resolveObjectPath(storageKey);

    try {
      await rm(objectPath, { force: true });
    } catch {
      // Object may already be absent — deletion is best-effort for local dev.
    }
  }

  getPublicUrl(storageKey: string | null): string | null {
    if (storageKey === null) {
      return null;
    }

    if (!isValidPublicMediaStorageKey(storageKey)) {
      return null;
    }

    const normalizedBase = this.baseUrl.replace(/\/$/, '');
    const encodedPath = encodePublicMediaStorageKey(storageKey);

    return `${normalizedBase}/api/v1/media/${encodedPath}`;
  }

  async readPublicObject(
    storageKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    if (!isValidPublicMediaStorageKey(storageKey)) {
      return null;
    }

    const objectPath = this.resolveObjectPath(storageKey);
    assertResolvedPathWithinRoot(this.storageRoot, objectPath);

    let fileStat;
    try {
      fileStat = await stat(objectPath);
    } catch {
      return null;
    }

    if (!fileStat.isFile()) {
      return null;
    }

    const buffer = await readFile(objectPath);
    const contentType = detectMediaContentType(buffer);

    if (contentType === null) {
      return null;
    }

    return { buffer, contentType };
  }

  async putObject(input: {
    storageKey: string;
    data: Buffer;
    contentType: string;
    maxSizeBytes: number;
    allowedContentTypes: readonly string[];
  }): Promise<ValidateUploadedObjectResult> {
    if (input.data.length > input.maxSizeBytes) {
      return { valid: false, reason: MEDIA_TOO_LARGE_REASON };
    }

    const detectedType = detectMediaContentType(input.data);
    if (
      detectedType === null ||
      !input.allowedContentTypes.includes(detectedType)
    ) {
      return { valid: false, reason: MEDIA_INVALID_TYPE_REASON };
    }

    await this.writeObject(input.storageKey, input.data);
    return { valid: true };
  }

  /** Used by upload handler (task 8) and unit tests to simulate client PUT. */
  async writeObject(storageKey: string, data: Buffer): Promise<void> {
    const objectPath = this.resolveObjectPath(storageKey);
    await mkdir(dirname(objectPath), { recursive: true });
    await writeFile(objectPath, data);
  }

  verifyUploadToken(token: string): UploadTokenPayload | null {
    const [payloadEncoded, signature] = token.split('.');
    if (!payloadEncoded || !signature) {
      return null;
    }

    const expectedSignature = this.sign(payloadEncoded);
    const signatureBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
      signatureBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(signatureBuffer, expectedBuffer)
    ) {
      return null;
    }

    let payload: UploadTokenPayload;
    try {
      payload = JSON.parse(
        Buffer.from(payloadEncoded, 'base64url').toString('utf8'),
      ) as UploadTokenPayload;
    } catch {
      return null;
    }

    if (Date.now() > payload.expiresAt) {
      return null;
    }

    return payload;
  }

  resolveObjectPath(storageKey: string): string {
    const objectPath = join(this.storageRoot, ...storageKey.split('/'));
    assertResolvedPathWithinRoot(this.storageRoot, objectPath);
    return objectPath;
  }

  private signUploadToken(payload: UploadTokenPayload): string {
    const payloadEncoded = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    return `${payloadEncoded}.${this.sign(payloadEncoded)}`;
  }

  private sign(value: string): string {
    return createHmac('sha256', this.signingSecret)
      .update(value)
      .digest('base64url');
  }
}

/** Minimal valid JPEG header for tests. */
export function createTestJpegBuffer(size = 128): Buffer {
  const buffer = Buffer.alloc(size, 0xff);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  return buffer;
}

/** Minimal valid PNG header for tests. */
export function createTestPngBuffer(size = 128): Buffer {
  const buffer = Buffer.alloc(size, 0x00);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  return buffer;
}

/** Minimal valid WebP header for tests. */
export function createTestWebpBuffer(size = 128): Buffer {
  const buffer = Buffer.alloc(size, 0x00);
  buffer.write('RIFF', 0, 'ascii');
  buffer.write('WEBP', 8, 'ascii');
  return buffer;
}

export function createRandomTestBuffer(size: number): Buffer {
  return randomBytes(size);
}
