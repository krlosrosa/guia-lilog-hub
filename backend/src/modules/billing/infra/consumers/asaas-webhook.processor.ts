import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';

import { QUEUE_NAMES } from '~/core/queue/queue.constants';
import { ASAAS_WEBHOOK_JOB_NAME } from '~/modules/billing/application/gateways/asaas-webhook-job.enqueuer';
import { ProcessAsaasEventUseCase } from '~/modules/billing/application/use-cases/process-asaas-event/process-asaas-event.use-case';

interface AsaasWebhookJobData {
  webhookEventId: string;
}

@Injectable()
@Processor(QUEUE_NAMES.ASAAS_WEBHOOKS)
export class AsaasWebhookProcessor extends WorkerHost {
  constructor(
    private readonly processAsaasEventUseCase: ProcessAsaasEventUseCase,
  ) {
    super();
  }

  async process(job: Job<AsaasWebhookJobData>): Promise<void> {
    if (job.name !== ASAAS_WEBHOOK_JOB_NAME) {
      return;
    }

    await this.processAsaasEventUseCase.execute({
      webhookEventId: job.data.webhookEventId,
    });
  }
}
