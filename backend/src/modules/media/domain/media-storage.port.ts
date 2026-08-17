import type { MediaFailureReason } from '~/modules/media/domain/media-reason-codes';

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  expiresAt: string;
}

export type ValidateUploadedObjectResult =
  | { valid: true }
  | { valid: false; reason: MediaFailureReason };

export abstract class MediaStoragePort {
  abstract createPresignedUpload(input: {
    storageKey: string;
    contentType: string;
    maxSizeBytes: number;
    expiresInSeconds: number;
  }): Promise<PresignedUploadResult>;

  abstract validateUploadedObject(input: {
    storageKey: string;
    allowedContentTypes: readonly string[];
    maxSizeBytes: number;
  }): Promise<ValidateUploadedObjectResult>;

  abstract deleteObject(storageKey: string): Promise<void>;

  abstract getPublicUrl(storageKey: string | null): string | null;

  abstract readPublicObject(
    storageKey: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null>;

  abstract putObject(input: {
    storageKey: string;
    data: Buffer;
    contentType: string;
    maxSizeBytes: number;
    allowedContentTypes: readonly string[];
  }): Promise<ValidateUploadedObjectResult>;
}
