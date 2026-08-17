import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';

import { LoginLockService } from '~/infra/redis/login-lock.service';
import { LoginUseCase } from '~/modules/auth/application/login.use-case';
import {
  INVALID_CREDENTIALS_REASON,
  LOGIN_LOCKED_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import type { IUserAuthDto } from '~/modules/auth/domain/user.entity';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, 'local') {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly loginLockService: LoginLockService,
  ) {
    super({
      usernameField: 'email',
      passwordField: 'password',
    });
  }

  async validate(email: string, password: string): Promise<IUserAuthDto> {
    const normalizedEmail = email.trim().toLowerCase();

    if (await this.loginLockService.isLocked(normalizedEmail)) {
      throw new HttpException(
        { reason: LOGIN_LOCKED_REASON },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const result = await this.loginUseCase.execute({
      email: normalizedEmail,
      password,
    });

    if (!result.success) {
      await this.loginLockService.recordFailure(normalizedEmail);
      if (await this.loginLockService.isLocked(normalizedEmail)) {
        throw new HttpException(
          { reason: LOGIN_LOCKED_REASON },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new UnauthorizedException({
        reason: INVALID_CREDENTIALS_REASON,
      });
    }

    await this.loginLockService.clearFailures(normalizedEmail);
    return result.user;
  }
}
