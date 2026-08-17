import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { PROFILE_PHONE_REQUIRED_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { EstablishmentRepository } from '~/modules/establishments/domain/establishment-repository.port';
import { Establishment } from '~/modules/establishments/domain/establishment.entity';
import type { IEstablishmentDto } from '~/modules/establishments/domain/establishment.entity';
import { SlugGenerator } from '~/modules/establishments/domain/slug-generator.service';

export interface CreateEstablishmentInput {
  userId: string;
  cityId: string;
  name: string;
}

export type CreateEstablishmentOutput =
  | { success: true; establishment: IEstablishmentDto }
  | { success: false; reason: typeof PROFILE_PHONE_REQUIRED_REASON };

@Injectable()
export class CreateEstablishmentUseCase extends AbstractUseCase<
  CreateEstablishmentInput,
  CreateEstablishmentOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
  ) {
    super();
  }

  async execute(
    input: CreateEstablishmentInput,
  ): Promise<CreateEstablishmentOutput> {
    const owner = await this.establishmentOwnerRepository.findByUserId(
      input.userId,
    );

    if (!owner?.phone) {
      return { success: false, reason: PROFILE_PHONE_REQUIRED_REASON };
    }

    const existingSlugs = await this.establishmentRepository.listSlugsByCity(
      input.cityId,
    );
    const slug = SlugGenerator.generateUniqueSlug(input.name, existingSlugs);

    const establishment = Establishment.createNew({
      ownerId: owner.id,
      cityId: input.cityId,
      name: input.name,
      slug,
    });

    await this.establishmentRepository.save(establishment);

    return { success: true, establishment: establishment.toDto() };
  }
}
