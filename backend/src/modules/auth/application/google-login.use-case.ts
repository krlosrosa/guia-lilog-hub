import { Inject, Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { GoogleTokenVerifier } from '~/modules/auth/application/google-token-verifier.port';
import {
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  GOOGLE_TOKEN_INVALID_REASON,
  INVALID_CREDENTIALS_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User, type IUserAuthDto } from '~/modules/auth/domain/user.entity';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

export interface GoogleLoginInput {
  idToken: string;
}

export type GoogleLoginOutput =
  | { success: true; user: IUserAuthDto }
  | {
      success: false;
      reason:
        | typeof GOOGLE_TOKEN_INVALID_REASON
        | typeof ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON
        | typeof INVALID_CREDENTIALS_REASON;
    };

@Injectable()
export class GoogleLoginUseCase extends AbstractUseCase<
  GoogleLoginInput,
  GoogleLoginOutput
> {
  constructor(
    @Inject(GoogleTokenVerifier)
    private readonly googleTokenVerifier: GoogleTokenVerifier,
    @Inject(UserRepository)
    private readonly userRepository: UserRepository,
    @Inject(EstablishmentOwnerRepository)
    private readonly establishmentOwnerRepository: EstablishmentOwnerRepository,
  ) {
    super();
  }

  async execute(input: GoogleLoginInput): Promise<GoogleLoginOutput> {
    let tokenPayload;

    try {
      tokenPayload = await this.googleTokenVerifier.verify(input.idToken);
    } catch {
      return { success: false, reason: GOOGLE_TOKEN_INVALID_REASON };
    }

    if (!tokenPayload?.emailVerified) {
      return { success: false, reason: GOOGLE_TOKEN_INVALID_REASON };
    }

    const email = tokenPayload.email.trim().toLowerCase();
    const displayName = tokenPayload.name?.trim() || email.split('@')[0] || 'Owner';
    const existingUser = await this.userRepository.findByEmail(email);

    if (existingUser) {
      if (
        existingUser.role === 'SUPER_ADMIN' ||
        existingUser.role === 'FRANCHISEE'
      ) {
        return {
          success: false,
          reason: ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
        };
      }

      const owner = await this.establishmentOwnerRepository.findByUserId(
        existingUser.id,
      );

      if (!owner?.isActive) {
        return { success: false, reason: INVALID_CREDENTIALS_REASON };
      }

      if (existingUser.externalId !== tokenPayload.sub) {
        existingUser.syncGoogleExternalId(tokenPayload.sub);
        await this.userRepository.save(existingUser);
      }

      return { success: true, user: existingUser.toAuthDto() };
    }

    const user = User.createGoogleOwner({
      email,
      externalId: tokenPayload.sub,
    });
    const savedUser = await this.userRepository.save(user);

    const owner = EstablishmentOwner.createNew({
      userId: savedUser.id,
      name: displayName,
    });
    await this.establishmentOwnerRepository.save(owner);

    return { success: true, user: savedUser.toAuthDto() };
  }
}

