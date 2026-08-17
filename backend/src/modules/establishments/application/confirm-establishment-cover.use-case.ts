import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { resolveEstablishmentForTenant } from '~/modules/establishments/application/resolve-establishment-for-tenant';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';
import { isStorageKeyForEstablishment } from '~/modules/media/domain/media-key.util';
import {
  MEDIA_KEY_FORBIDDEN_REASON,
  type MediaFailureReason,
} from '~/modules/media/domain/media-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';
import {
  MEDIA_ALLOWED_CONTENT_TYPES,
  MEDIA_MAX_FILE_SIZE_BYTES,
} from '~/modules/media/domain/media.constants';

export interface ConfirmEstablishmentCoverInput extends EstablishmentScopedInput {
  storageKey: string;
}

export type ConfirmEstablishmentCoverOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof MEDIA_KEY_FORBIDDEN_REASON }
  | { success: false; reason: MediaFailureReason };

@Injectable()
export class ConfirmEstablishmentCoverUseCase extends AbstractUseCase<
  ConfirmEstablishmentCoverInput,
  ConfirmEstablishmentCoverOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: ConfirmEstablishmentCoverInput,
  ): Promise<ConfirmEstablishmentCoverOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    if (
      !isStorageKeyForEstablishment(input.storageKey, input.establishmentId) ||
      !input.storageKey.includes('/cover/')
    ) {
      return { success: false, reason: MEDIA_KEY_FORBIDDEN_REASON };
    }

    const validation = await this.mediaStorage.validateUploadedObject({
      storageKey: input.storageKey,
      allowedContentTypes: MEDIA_ALLOWED_CONTENT_TYPES,
      maxSizeBytes: MEDIA_MAX_FILE_SIZE_BYTES,
    });

    if (!validation.valid) {
      return { success: false, reason: validation.reason };
    }

    const previousKey = resolved.establishment.coverPhotoKey;
    resolved.establishment.setCoverPhotoKey(input.storageKey);
    await this.establishmentRepository.save(resolved.establishment);

    if (previousKey && previousKey !== input.storageKey) {
      await this.mediaStorage.deleteObject(previousKey);
    }

    return {
      success: true,
      establishment: resolved.establishment.toDto(),
    };
  }
}
