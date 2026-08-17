import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import { EstablishmentPhotoRepository } from '~/modules/establishments/domain/establishment-photo-repository.port';
import type { EstablishmentPhoto } from '~/modules/establishments/domain/establishment-photo-repository.port';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { isStorageKeyForEstablishment } from '~/modules/media/domain/media-key.util';
import {
  MEDIA_KEY_FORBIDDEN_REASON,
  MEDIA_QUOTA_EXCEEDED_REASON,
  type MediaFailureReason,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';
import {
  MEDIA_ALLOWED_CONTENT_TYPES,
  MEDIA_GALLERY_MAX_PHOTOS,
  MEDIA_MAX_FILE_SIZE_BYTES,
} from '~/modules/media/domain/media.constants';

export interface AddEstablishmentGalleryPhotoInput extends EstablishmentScopedInput {
  storageKey: string;
}

export type AddEstablishmentGalleryPhotoOutput =
  | { success: true; photo: EstablishmentPhoto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof MEDIA_KEY_FORBIDDEN_REASON }
  | { success: false; reason: typeof MEDIA_QUOTA_EXCEEDED_REASON }
  | { success: false; reason: MediaFailureReason };

@Injectable()
export class AddEstablishmentGalleryPhotoUseCase extends AbstractUseCase<
  AddEstablishmentGalleryPhotoInput,
  AddEstablishmentGalleryPhotoOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentPhotoRepository: EstablishmentPhotoRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: AddEstablishmentGalleryPhotoInput,
  ): Promise<AddEstablishmentGalleryPhotoOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    if (
      !isStorageKeyForEstablishment(input.storageKey, input.establishmentId) ||
      !input.storageKey.includes('/gallery/')
    ) {
      return { success: false, reason: MEDIA_KEY_FORBIDDEN_REASON };
    }

    const photoCount =
      await this.establishmentPhotoRepository.countByEstablishmentId(
        input.establishmentId,
      );

    if (photoCount >= MEDIA_GALLERY_MAX_PHOTOS) {
      return { success: false, reason: MEDIA_QUOTA_EXCEEDED_REASON };
    }

    const validation = await this.mediaStorage.validateUploadedObject({
      storageKey: input.storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    if (!validation.valid) {
      return { success: false, reason: validation.reason };
    }

    const photo = await this.establishmentPhotoRepository.create({
      establishmentId: input.establishmentId,
      storageKey: input.storageKey,
      sortOrder: photoCount,
    });

    return { success: true, photo };
  }
}
