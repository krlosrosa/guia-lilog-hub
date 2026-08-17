import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  EXPIRE_CHECKOUT_SESSIONS_JOB,
  EXPIRE_GRACE_PERIODS_JOB,
  NOTIFY_TRIAL_ENDING_JOB,
} from '~/modules/billing/application/gateways/billing-maintenance.constants';
import { ExpireCheckoutSessionsUseCase } from '~/modules/billing/application/use-cases/expire-checkout-sessions/expire-checkout-sessions.use-case';
import { ExpireGracePeriodsUseCase } from '~/modules/billing/application/use-cases/expire-grace-periods/expire-grace-periods.use-case';
import { NotifyTrialEndingUseCase } from '~/modules/billing/application/use-cases/notify-trial-ending/notify-trial-ending.use-case';

@Injectable()
@Processor(QUEUE_NAMES.BILLING_MAINTENANCE)
export class BillingMaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(BillingMaintenanceProcessor.name);

  constructor(
    private readonly expireGracePeriodsUseCase: ExpireGracePeriodsUseCase,
    private readonly notifyTrialEndingUseCase: NotifyTrialEndingUseCase,
    private readonly expireCheckoutSessionsUseCase: ExpireCheckoutSessionsUseCase,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    try {
      if (job.name === EXPIRE_GRACE_PERIODS_JOB) {
        await this.expireGracePeriodsUseCase.execute({});
        return;
      }

      if (job.name === EXPIRE_CHECKOUT_SESSIONS_JOB) {
        await this.expireCheckoutSessionsUseCase.execute({});
        return;
      }

      if (job.name === NOTIFY_TRIAL_ENDING_JOB) {
        await this.notifyTrialEndingUseCase.execute({});
        return;
      }

      this.logger.warn(
        JSON.stringify({
          queue: QUEUE_NAMES.BILLING_MAINTENANCE,
          jobName: job.name,
          message: 'Unknown billing maintenance job',
        }),
      );
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          queue: QUEUE_NAMES.BILLING_MAINTENANCE,
          jobName: job.name,
          jobId: job.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        }),
      );
      throw error;
    }
  }
}
