import {
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';

import type { LoginLockService } from '~/infra/redis/login-lock.service';
import type { LoginUseCase } from '~/modules/auth/application/login.use-case';
import {
  INVALID_CREDENTIALS_REASON,
} from '~/modules/auth/domain/auth-reason-codes';
import { LocalStrategy } from '~/modules/auth/infra/local.strategy';

describe('LocalStrategy', () => {
  let loginUseCase: LoginUseCase;
  let loginLockService: LoginLockService;
  let strategy: LocalStrategy;

  beforeEach(() => {
    loginUseCase = {
      execute: vi.fn(),
    } as unknown as LoginUseCase;
    loginLockService = {
      isLocked: vi.fn().mockResolvedValue(false),
      recordFailure: vi.fn().mockResolvedValue(undefined),
      clearFailures: vi.fn().mockResolvedValue(undefined),
    } as unknown as LoginLockService;
    strategy = new LocalStrategy(loginUseCase, loginLockService);
  });

  it('returns user on successful login and clears lock counter', async () => {
    vi.mocked(loginUseCase.execute).mockResolvedValue({
      success: true,
      user: {
        id: 'user-id',
        email: 'admin@example.com',
        role: 'SUPER_ADMIN',
        mustChangePassword: true,
      },
    });

    const user = await strategy.validate('admin@example.com', 'secret');

    expect(user.email).toBe('admin@example.com');
    expect(loginLockService.clearFailures).toHaveBeenCalledWith(
      'admin@example.com',
    );
  });

  it('throws 401 with INVALID_CREDENTIALS on failed login', async () => {
    vi.mocked(loginUseCase.execute).mockResolvedValue({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });

    await expect(strategy.validate('a@b.com', 'wrong')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(loginLockService.recordFailure).toHaveBeenCalledWith('a@b.com');
  });

  it('throws 429 with LOGIN_LOCKED when account is locked before attempt', async () => {
    vi.mocked(loginLockService.isLocked).mockResolvedValue(true);

    await expect(strategy.validate('a@b.com', 'secret')).rejects.toThrow(
      HttpException,
    );
  });

  it('throws 429 after failure pushes account over the lock threshold', async () => {
    vi.mocked(loginLockService.isLocked)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    vi.mocked(loginUseCase.execute).mockResolvedValue({
      success: false,
      reason: INVALID_CREDENTIALS_REASON,
    });

    await expect(strategy.validate('a@b.com', 'wrong')).rejects.toThrow(
      HttpException,
    );
  });
});
