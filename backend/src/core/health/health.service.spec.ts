import { DrizzleService } from '~/core/database/drizzle.service';

import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns degraded when database check fails', async () => {
    const drizzleService = {
      db: {
        execute: vi.fn().mockRejectedValue(new Error('db down')),
      },
    } as unknown as DrizzleService;

    const configService = {
      get: vi.fn().mockReturnValue('redis://127.0.0.1:6399'),
    };

    const service = new HealthService(drizzleService, configService as never);
    const result = await service.checkLive();

    expect(result.db).toBe('down');
    expect(result.status).toBe('degraded');
  });

  it('reports db up when SELECT 1 succeeds', async () => {
    const drizzleService = {
      db: {
        execute: vi.fn().mockResolvedValue(undefined),
      },
    } as unknown as DrizzleService;

    const configService = {
      get: vi.fn().mockReturnValue('redis://127.0.0.1:6399'),
    };

    const service = new HealthService(drizzleService, configService as never);
    const result = await service.checkLive();

    expect(result.db).toBe('up');
  });
});
