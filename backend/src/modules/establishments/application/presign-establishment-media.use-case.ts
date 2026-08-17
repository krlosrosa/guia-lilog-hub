import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import {
  buildMediaStorageKey,
  isAllowedMediaContentType,
} from '~/modules/media/domain/media-key.util';
import {
  MEDIA_INVALID_TYPE_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
} from '~/modules/media/domain/media-reason-codes';
import {
  MediaStoragePort,
  type PresignedUploadResult,
} from '~/modules/media/domain/media-storage.port';
import {
  MEDIA_GALLERY_MAX_PHOTOS,
  MEDIA_MAX_FILE_SIZE_BYTES,
  MEDIA_PRESIGN_EXPIRY_SECONDS,
  type MediaUploadKind,
} from '~/modules/media/domain/media.constants';

export interface PresignEstablishmentMediaInput extends EstablishmentScopedInput {
  kind: MediaUploadKind;
  contentType: string;
}

export type PresignEstablishmentMediaOutput =
  | { success: true; presign: PresignedUploadResult }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof MEDIA_INVALID_TYPE_REASON }
  | { success: false; reason: typeof MEDIA_QUOTA_EXCEEDED_REASON };

@Injectable()
export class PresignEstablishmentMediaUseCase extends AbstractUseCase<
  PresignEstablishmentMediaInput,
  PresignEstablishmentMediaOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentPhotoRepository: EstablishmentPhotoRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: PresignEstablishmentMediaInput,
  ): Promise<PresignEstablishmentMediaOutput> {
    if (!isAllowedMediaContentType(input.contentType)) {
      return { success: false, reason: MEDIA_INVALID_TYPE_REASON };
    }

    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    if (input.kind === 'gallery') {
      const photoCount =
        await this.establishmentPhotoRepository.countByEstablishmentId(
          input.establishmentId,
        );

      if (photoCount >= MEDIA_GALLERY_MAX_PHOTOS) {
        return { success: false, reason: MEDIA_QUOTA_EXCEEDED_REASON };
      }
    }

    const storageKey = buildMediaStorageKey(
      input.establishmentId,
      input.kind,
      input.contentType,
    );

    const presign = await this.mediaStorage.createPresignedUpload({
      storageKey,
      contentType: input.contentType,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
      expiresInSeconds: MEDIA_PRESIGN_EXPIRY_SECONDS,
    });

    return { success: true, presign };
  }
}
