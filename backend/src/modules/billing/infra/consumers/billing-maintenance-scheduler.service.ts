import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  BILLING_MAINTENANCE_DAILY_CRON,
  EXPIRE_CHECKOUT_SESSIONS_JOB,
  EXPIRE_CHECKOUT_SESSIONS_SCHEDULER_ID,
  EXPIRE_GRACE_PERIODS_JOB,
  EXPIRE_GRACE_PERIODS_SCHEDULER_ID,
  NOTIFY_TRIAL_ENDING_JOB,
  NOTIFY_TRIAL_ENDING_SCHEDULER_ID,
} from '~/modules/billing/application/gateways/billing-maintenance.constants';

@Injectable()
export class BillingMaintenanceSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(BillingMaintenanceSchedulerService.name);

  constructor(
    @InjectQueue(QUEUE_NAMES.BILLING_MAINTENANCE)
    private readonly billingMaintenanceQueue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.billingMaintenanceQueue.upsertJobScheduler(
      EXPIRE_GRACE_PERIODS_SCHEDULER_ID,
      { pattern: BILLING_MAINTENANCE_DAILY_CRON },
      {
        name: EXPIRE_GRACE_PERIODS_JOB,
        data: {},
      },
    );

    await this.billingMaintenanceQueue.upsertJobScheduler(
      EXPIRE_CHECKOUT_SESSIONS_SCHEDULER_ID,
      { pattern: BILLING_MAINTENANCE_DAILY_CRON },
      {
        name: EXPIRE_CHECKOUT_SESSIONS_JOB,
        data: {},
      },
    );

    await this.billingMaintenanceQueue.upsertJobScheduler(
      NOTIFY_TRIAL_ENDING_SCHEDULER_ID,
      { pattern: BILLING_MAINTENANCE_DAILY_CRON },
      {
        name: NOTIFY_TRIAL_ENDING_JOB,
        data: {},
      },
    );

    this.logger.log(
      JSON.stringify({
        queue: QUEUE_NAMES.BILLING_MAINTENANCE,
        schedulers: [
          EXPIRE_GRACE_PERIODS_SCHEDULER_ID,
          EXPIRE_CHECKOUT_SESSIONS_SCHEDULER_ID,
          NOTIFY_TRIAL_ENDING_SCHEDULER_ID,
        ],
        cron: BILLING_MAINTENANCE_DAILY_CRON,
      }),
    );
  }
}
