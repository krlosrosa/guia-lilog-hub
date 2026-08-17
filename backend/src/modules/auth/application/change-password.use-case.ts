import { Inject, Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import {
  INVALID_CREDENTIALS_REASON,
  USER_NOT_FOUND_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import type { IUserAuthDto } from '~/modules/auth/domain/user.entity';

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export type ChangePasswordOutput =
  | { success: true; user: IUserAuthDto }
  | {
      success: false;
      reason: typeof INVALID_CREDENTIALS_REASON | typeof USER_NOT_FOUND_REASON;
    };

@Injectable()
export class ChangePasswordUseCase extends AbstractUseCase<
  ChangePasswordInput,
  ChangePasswordOutput
> {
  constructor(
    @Inject(UserRepository)
    private readonly userRepository: UserRepository,
    @Inject(PasswordHasher)
    private readonly passwordHasher: PasswordHasher,
  ) {
    super();
  }

  async execute(input: ChangePasswordInput): Promise<ChangePasswordOutput> {
    const user = await this.userRepository.findById(input.userId);

    if (!user) {
      return { success: false, reason: USER_NOT_FOUND_REASON };
    }

    if (!user.passwordHash) {
      return { success: false, reason: INVALID_CREDENTIALS_REASON };
    }

    const currentMatches = await this.passwordHasher.compare(
      input.currentPassword,
      user.passwordHash,
    );

    if (!currentMatches) {
      return { success: false, reason: INVALID_CREDENTIALS_REASON };
    }

    const newHash = await this.passwordHasher.hash(input.newPassword);
    user.changePassword(newHash);
    const saved = await this.userRepository.save(user);

    return { success: true, user: saved.toAuthDto() };
  }
}
