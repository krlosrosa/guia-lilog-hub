import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import type { EstablishmentOwnerMeDto } from '~/modules/establishment-owners/application/get-establishment-owner-me.use-case';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';

export interface PatchEstablishmentOwnerMeInput {
  userId: string;
  phone: string;
}

export type PatchEstablishmentOwnerMeOutput =
  | { success: true; profile: EstablishmentOwnerMeDto }
  | { success: false; reason: typeof ESTABLISHMENT_OWNER_NOT_FOUND_REASON };

@Injectable()
export class PatchEstablishmentOwnerMeUseCase extends AbstractUseCase<
  PatchEstablishmentOwnerMeInput,
  PatchEstablishmentOwnerMeOutput
> {
  constructor(
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
    private readonly userRepository: UserRepository,
  ) {
    super();
  }

  async execute(
    input: PatchEstablishmentOwnerMeInput,
  ): Promise<PatchEstablishmentOwnerMeOutput> {
    const owner = await this.establishmentOwnerRepository.findByUserId(
      input.userId,
    );

    if (!owner) {
      return { success: false, reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON };
    }

    const user = await this.userRepository.findById(owner.userId);

    if (!user) {
      return { success: false, reason: ESTABLISHMENT_OWNER_NOT_FOUND_REASON };
    }

    owner.updatePhone(input.phone);
    await this.establishmentOwnerRepository.save(owner);

    return {
      success: true,
      profile: {
        name: owner.name,
        email: user.email.toString(),
        phone: owner.phone,
        profileComplete: owner.profileComplete,
      },
    };
  }
}
