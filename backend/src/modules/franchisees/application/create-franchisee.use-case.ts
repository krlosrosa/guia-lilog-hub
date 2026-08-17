import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import {
  FRANCHISEE_CITY_INACTIVE_REASON,
  FRANCHISEE_CITY_OCCUPIED_REASON,
  FRANCHISEE_EMAIL_DUPLICATE_REASON,
} from '~/modules/franchisees/domain/franchisee-reason-codes';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import {
  Franchisee,
  type IFranchiseeDto,
} from '~/modules/franchisees/domain/franchisee.entity';

export interface CreateFranchiseeInput {
  name: string;
  email: string;
  phone: string;
  commissionRate: number;
  cityIds: string[];
}

export type CreateFranchiseeOutput =
  | { success: true; franchisee: IFranchiseeDto; temporaryPassword: string }
  | { success: false; reason: typeof FRANCHISEE_EMAIL_DUPLICATE_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_INACTIVE_REASON }
  | { success: false; reason: typeof FRANCHISEE_CITY_OCCUPIED_REASON };

@Injectable()
export class CreateFranchiseeUseCase extends AbstractUseCase<
  CreateFranchiseeInput,
  CreateFranchiseeOutput
> {
  constructor(
    private readonly franchiseeRepository: FranchiseeRepository,
    private readonly userRepository: UserRepository,
    private readonly cityRepository: CityRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {
    super();
  }

  async execute(input: CreateFranchiseeInput): Promise<CreateFranchiseeOutput> {
    const emailDuplicate = await this.franchiseeRepository.existsEmail(
      input.email,
    );

    if (emailDuplicate) {
      return { success: false, reason: FRANCHISEE_EMAIL_DUPLICATE_REASON };
    }

    for (const cityId of input.cityIds) {
      const city = await this.cityRepository.findById(cityId);

      if (!city || !city.isActive) {
        return { success: false, reason: FRANCHISEE_CITY_INACTIVE_REASON };
      }

      const occupied =
        await this.franchiseeRepository.hasActiveFranchiseeOnCity(cityId);

      if (occupied) {
        return { success: false, reason: FRANCHISEE_CITY_OCCUPIED_REASON };
      }
    }

    const temporaryPassword = randomBytes(12).toString('base64url');
    const passwordHash = await this.passwordHasher.hash(temporaryPassword);

    const user = User.createNew({
      email: input.email,
      passwordHash,
      role: 'FRANCHISEE',
      mustChangePassword: true,
    });

    const savedUser = await this.userRepository.save(user);

    const franchisee = Franchisee.createNew({
      userId: savedUser.id,
      name: input.name,
      phone: input.phone,
      commissionRate: input.commissionRate,
    });

    await this.franchiseeRepository.save(franchisee);

    for (const cityId of input.cityIds) {
      await this.franchiseeRepository.linkCity(franchisee.id, cityId);
    }

    return {
      success: true,
      franchisee: franchisee.toDto(),
      temporaryPassword,
    };
  }
}
