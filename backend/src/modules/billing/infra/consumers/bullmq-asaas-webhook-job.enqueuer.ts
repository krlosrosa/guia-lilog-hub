import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import {
  ASAAS_WEBHOOK_JOB_NAME,
  AsaasWebhookJobEnqueuer,
} from '~/modules/billing/application/gateways/asaas-webhook-job.enqueuer';

@Injectable()
export class BullMqAsaasWebhookJobEnqueuer extends AsaasWebhookJobEnqueuer {
  constructor(
    @InjectQueue(QUEUE_NAMES.ASAAS_WEBHOOKS)
    private readonly queue: Queue,
  ) {
    super();
  }

  async enqueue(webhookEventId: string): Promise<void> {
    await this.queue.add(ASAAS_WEBHOOK_JOB_NAME, { webhookEventId });
  }
}
