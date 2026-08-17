import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { detectMediaContentType } from '~/modules/media/domain/media-mime.util';
import {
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

// Only the leading bytes are needed to sniff the magic number of supported types.
const SNIFF_RANGE_HEADER = 'bytes=0-15';

interface S3ObjectBody {
  transformToByteArray(): Promise<Uint8Array>;
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as {
    name?: string;
    $metadata?: { httpStatusCode?: number };
  };

  return (
    candidate.name === 'NotFound' ||
    candidate.name === 'NoSuchKey' ||
    candidate.$metadata?.httpStatusCode === 404
  );
}

@Injectable()
export class S3MediaStorageAdapter extends MediaStoragePort {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(private readonly configService: ConfigService) {
    super();

    const accountId = this.configService.getOrThrow<string>('R2_ACCOUNT_ID');
    this.bucket = this.configService.getOrThrow<string>('R2_BUCKET');
    this.publicBaseUrl = this.configService
      .getOrThrow<string>('STORAGE_PUBLIC_BASE_URL')
      .replace(/\/$/, '');

    const endpoint =
      this.configService.get<string>('R2_ENDPOINT') ??
      `https://${accountId}.r2.cloudflarestorage.com`;

    this.client = new S3Client({
      region: 'auto',
      endpoint,
      // R2 requires path-style addressing (bucket in the path, not the host).
      forcePathStyle: true,
      credentials: {
        accessKeyId: this.configService.getOrThrow<string>('R2_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.getOrThrow<string>(
          'R2_SECRET_ACCESS_KEY',
        ),
      },
    });
  }

  async createPresignedUpload(input: {
    storageKey: string;
    contentType: string;
    maxSizeBytes: number;
    expiresInSeconds: number;
  }): Promise<PresignedUploadResult> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: input.storageKey,
      // Binds the signature to the content type — the client must send a matching header.
      ContentType: input.contentType,
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: input.expiresInSeconds,
    });

    return {
      uploadUrl,
      storageKey: input.storageKey,
      expiresAt: new Date(
        Date.now() + input.expiresInSeconds * 1000,
      ).toISOString(),
    };
  }

  async validateUploadedObject(input: {
    storageKey: string;
    allowedContentTypes: readonly string[];
    maxSizeBytes: number;
  }): Promise<ValidateUploadedObjectResult> {
    let contentLength: number | undefined;
    try {
      const head = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: input.storageKey }),
      );
      contentLength = head.ContentLength;
    } catch (error) {
      if (isNotFoundError(error)) {
        return { valid: false, reason: MEDIA_OBJECT_NOT_FOUND_REASON };
      }
      throw error;
    }

    if (contentLength !== undefined && contentLength > input.maxSizeBytes) {
      return { valid: false, reason: MEDIA_TOO_LARGE_REASON };
    }

    const sniffed = await this.readObjectBytes(
      input.storageKey,
      SNIFF_RANGE_HEADER,
    );
    if (sniffed === null) {
      return { valid: false, reason: MEDIA_OBJECT_NOT_FOUND_REASON };
    }

    const detectedType = detectMediaContentType(sniffed);
    if (detectedType === null || !input.allowedContentTypes.includes(detectedType)) {
      return { valid: false, reason: MEDIA_INVALID_TYPE_REASON };
    }

    return { valid: true };
  }

  async deleteObject(storageKey: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: storageKey }),
      );
    } catch {
      // Deletion is best-effort; a missing object is already the desired state.
    }
  }

  getPublicUrl(storageKey: string | null): string | null {
    if (storageKey === null || !isValidPublicMediaStorageKey(storageKey)) {
      return null;
    }

    return `${this.publicBaseUrl}/${encodePublicMediaStorageKey(storageKey)}`;
  }

  async readPublicObject(
    storageKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    if (!isValidPublicMediaStorageKey(storageKey)) {
      return null;
    }

    const bytes = await this.readObjectBytes(storageKey);
    if (bytes === null) {
      return null;
    }

    const buffer = Buffer.from(bytes);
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
    if (detectedType === null || !input.allowedContentTypes.includes(detectedType)) {
      return { valid: false, reason: MEDIA_INVALID_TYPE_REASON };
    }

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.storageKey,
        Body: input.data,
        ContentType: detectedType,
      }),
    );

    return { valid: true };
  }

  private async readObjectBytes(
    storageKey: string,
    range?: string,
  ): Promise<Buffer | null> {
    try {
      const output = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: storageKey,
          Range: range,
        }),
      );

      if (!output.Body) {
        return null;
      }

      const bytes = await (output.Body as unknown as S3ObjectBody).transformToByteArray();
      return Buffer.from(bytes);
    } catch (error) {
      if (isNotFoundError(error)) {
        return null;
      }
      throw error;
    }
  }
}
