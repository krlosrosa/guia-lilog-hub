import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { ESTABLISHMENT_OWNER_NOT_FOUND_REASON } from '~/modules/establishment-owners/domain/establishment-owner-reason-codes';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';

export interface GetEstablishmentOwnerMeInput {
  userId: string;
}

export interface EstablishmentOwnerMeDto {
  name: string;
  email: string;
  phone: string | null;
  profileComplete: boolean;
}

export type GetEstablishmentOwnerMeOutput =
  | { success: true; profile: EstablishmentOwnerMeDto }
  | { success: false; reason: typeof ESTABLISHMENT_OWNER_NOT_FOUND_REASON };

@Injectable()
export class GetEstablishmentOwnerMeUseCase extends AbstractUseCase<
  GetEstablishmentOwnerMeInput,
  GetEstablishmentOwnerMeOutput
> {
  constructor(
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
    private readonly userRepository: UserRepository,
  ) {
    super();
  }

  async execute(
    input: GetEstablishmentOwnerMeInput,
  ): Promise<GetEstablishmentOwnerMeOutput> {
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
