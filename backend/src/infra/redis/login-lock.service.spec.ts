import { ConfigService } from '@nestjs/config';

import { LoginLockService } from '~/infra/redis/login-lock.service';

describe('LoginLockService', () => {
  let service: LoginLockService;

  beforeEach(() => {
    const configService = {
      get: (key: string, defaultValue?: unknown) => {
        if (key === 'LOGIN_MAX_FAILURES') {
          return 3;
        }
        if (key === 'LOGIN_LOCK_TTL_SECONDS') {
          return 900;
        }
        if (key === 'LOGIN_LOCK_STORE') {
          return 'memory';
        }
        return defaultValue;
      },
      getOrThrow: () => {
        throw new Error('unexpected getOrThrow in memory mode');
      },
    } as unknown as ConfigService;

    service = new LoginLockService(configService);
    service.onModuleInit();
  });

  it('is not locked before failures reach the threshold', async () => {
    await expect(service.isLocked('user@example.com')).resolves.toBe(false);
  });

  it('locks after max consecutive failures', async () => {
    const email = 'locked@example.com';
    await service.recordFailure(email);
    await service.recordFailure(email);
    await service.recordFailure(email);
    await expect(service.isLocked(email)).resolves.toBe(true);
  });

  it('clears failures after successful login', async () => {
    const email = 'clear@example.com';
    await service.recordFailure(email);
    await service.recordFailure(email);
    await service.clearFailures(email);
    await expect(service.isLocked(email)).resolves.toBe(false);
  });
});
