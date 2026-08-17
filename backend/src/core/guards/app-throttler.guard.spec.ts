import { ExecutionContext } from '@nestjs/common';

import { AppThrottlerGuard } from '~/core/guards/app-throttler.guard';

describe('AppThrottlerGuard', () => {
  const originalThrottleDisabled = process.env.THROTTLE_DISABLED;

  afterEach(() => {
    if (originalThrottleDisabled === undefined) {
      delete process.env.THROTTLE_DISABLED;
    } else {
      process.env.THROTTLE_DISABLED = originalThrottleDisabled;
    }
  });

  it('skips throttling when THROTTLE_DISABLED is true', async () => {
    process.env.THROTTLE_DISABLED = 'true';
    const guard = Object.create(AppThrottlerGuard.prototype) as AppThrottlerGuard;

    await expect(
      guard.shouldSkip({} as ExecutionContext),
    ).resolves.toBe(true);
  });
});
