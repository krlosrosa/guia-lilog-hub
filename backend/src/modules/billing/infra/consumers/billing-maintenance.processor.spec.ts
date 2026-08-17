import { vi } from 'vitest';

import {
  EXPIRE_CHECKOUT_SESSIONS_JOB,
  EXPIRE_GRACE_PERIODS_JOB,
  NOTIFY_TRIAL_ENDING_JOB,
} from '~/modules/billing/application/gateways/billing-maintenance.constants';
import { BillingMaintenanceProcessor } from '~/modules/billing/infra/consumers/billing-maintenance.processor';

describe('BillingMaintenanceProcessor', () => {
  it('delegates expire-grace-periods jobs to the use case', async () => {
    const expireGracePeriodsUseCase = {
      execute: vi.fn(async () => ({ suspendedCount: 2 })),
    };
    const expireCheckoutSessionsUseCase = {
      execute: vi.fn(async () => ({ expiredCount: 1 })),
    };
    const notifyTrialEndingUseCase = {
      execute: vi.fn(async () => ({
        endingNotificationsSent: 0,
        expiredNotificationsSent: 0,
      })),
    };

    const processor = new BillingMaintenanceProcessor(
      expireGracePeriodsUseCase as never,
      notifyTrialEndingUseCase as never,
      expireCheckoutSessionsUseCase as never,
    );

    await processor.process({
      name: EXPIRE_GRACE_PERIODS_JOB,
      data: {},
    } as never);

    expect(expireGracePeriodsUseCase.execute).toHaveBeenCalledTimes(1);
    expect(notifyTrialEndingUseCase.execute).not.toHaveBeenCalled();
  });

  it('delegates notify-trial-ending jobs to the use case', async () => {
    const expireGracePeriodsUseCase = {
      execute: vi.fn(async () => ({ suspendedCount: 0 })),
    };
    const expireCheckoutSessionsUseCase = {
      execute: vi.fn(async () => ({ expiredCount: 0 })),
    };
    const notifyTrialEndingUseCase = {
      execute: vi.fn(async () => ({
        endingNotificationsSent: 1,
        expiredNotificationsSent: 0,
      })),
    };

    const processor = new BillingMaintenanceProcessor(
      expireGracePeriodsUseCase as never,
      notifyTrialEndingUseCase as never,
      expireCheckoutSessionsUseCase as never,
    );

    await processor.process({
      name: NOTIFY_TRIAL_ENDING_JOB,
      data: {},
    } as never);

    expect(notifyTrialEndingUseCase.execute).toHaveBeenCalledTimes(1);
  });

  it('delegates expire-checkout-sessions jobs to the use case', async () => {
    const expireGracePeriodsUseCase = {
      execute: vi.fn(async () => ({ suspendedCount: 0 })),
    };
    const expireCheckoutSessionsUseCase = {
      execute: vi.fn(async () => ({ expiredCount: 3 })),
    };
    const notifyTrialEndingUseCase = {
      execute: vi.fn(async () => ({
        endingNotificationsSent: 0,
        expiredNotificationsSent: 0,
      })),
    };

    const processor = new BillingMaintenanceProcessor(
      expireGracePeriodsUseCase as never,
      notifyTrialEndingUseCase as never,
      expireCheckoutSessionsUseCase as never,
    );

    await processor.process({
      name: EXPIRE_CHECKOUT_SESSIONS_JOB,
      data: {},
    } as never);

    expect(expireCheckoutSessionsUseCase.execute).toHaveBeenCalledTimes(1);
  });
});
