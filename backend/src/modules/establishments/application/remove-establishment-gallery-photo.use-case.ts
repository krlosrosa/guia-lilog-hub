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
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export interface RemoveEstablishmentGalleryPhotoInput extends EstablishmentScopedInput {
  photoId: string;
}

export type RemoveEstablishmentGalleryPhotoOutput =
  | { success: true }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class RemoveEstablishmentGalleryPhotoUseCase extends AbstractUseCase<
  RemoveEstablishmentGalleryPhotoInput,
  RemoveEstablishmentGalleryPhotoOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentPhotoRepository: EstablishmentPhotoRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: RemoveEstablishmentGalleryPhotoInput,
  ): Promise<RemoveEstablishmentGalleryPhotoOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    const photo = await this.establishmentPhotoRepository.findById(
      input.photoId,
    );

    if (!photo || photo.establishmentId !== input.establishmentId) {
      return { success: false, reason: ESTABLISHMENT_NOT_FOUND_REASON };
    }

    await this.establishmentPhotoRepository.deleteById(input.photoId);
    await this.mediaStorage.deleteObject(photo.storageKey);

    return { success: true };
  }
}
