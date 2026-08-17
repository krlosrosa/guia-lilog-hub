import { Inject, Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { INVALID_CREDENTIALS_REASON } from '~/modules/auth/domain/auth-reason-codes';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import type { IUserAuthDto } from '~/modules/auth/domain/user.entity';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';

export interface LoginInput {
  email: string;
  password: string;
}

export type LoginOutput =
  | { success: true; user: IUserAuthDto }
  | { success: false; reason: typeof INVALID_CREDENTIALS_REASON };

@Injectable()
export class LoginUseCase extends AbstractUseCase<LoginInput, LoginOutput> {
  constructor(
    @Inject(UserRepository)
    private readonly userRepository: UserRepository,
    @Inject(PasswordHasher)
    private readonly passwordHasher: PasswordHasher,
    @Inject(FranchiseeRepository)
    private readonly franchiseeRepository: FranchiseeRepository,
  ) {
    super();
  }

  async execute(input: LoginInput): Promise<LoginOutput> {
    const user = await this.userRepository.findByEmail(
      input.email.trim().toLowerCase(),
    );

    if (!user) {
      return { success: false, reason: INVALID_CREDENTIALS_REASON };
    }

    if (!user.passwordHash) {
      return { success: false, reason: INVALID_CREDENTIALS_REASON };
    }

    const passwordMatches = await this.passwordHasher.compare(
      input.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      return { success: false, reason: INVALID_CREDENTIALS_REASON };
    }

    if (user.role === 'FRANCHISEE') {
      const franchisee = await this.franchiseeRepository.findByUserId(user.id);
      if (!franchisee?.isActive) {
        return { success: false, reason: INVALID_CREDENTIALS_REASON };
      }
    }

    return { success: true, user: user.toAuthDto() };
  }
}
