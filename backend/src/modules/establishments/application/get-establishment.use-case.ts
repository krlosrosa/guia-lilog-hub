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
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';

export type GetEstablishmentInput = EstablishmentScopedInput;

export type GetEstablishmentOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class GetEstablishmentUseCase extends AbstractUseCase<
  GetEstablishmentInput,
  GetEstablishmentOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentPhotoRepository: EstablishmentPhotoRepository,
  ) {
    super();
  }

  async execute(input: GetEstablishmentInput): Promise<GetEstablishmentOutput> {
    const resolved = await resolveEstablishmentForTenant(
      this.establishmentRepository,
      input,
    );

    if (!resolved.success) {
      return resolved;
    }

    const establishmentDto = resolved.establishment.toDto();
    const photos = await this.establishmentPhotoRepository.listByEstablishmentId(
      resolved.establishment.id,
    );

    return {
      success: true,
      establishment: {
        ...establishmentDto,
        photos: photos.map((photo) => ({
          id: photo.id,
          storageKey: photo.storageKey,
          sortOrder: photo.sortOrder,
        })),
      },
    };
  }
}
