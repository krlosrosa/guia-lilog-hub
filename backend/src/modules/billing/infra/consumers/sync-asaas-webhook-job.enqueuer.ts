import { Injectable } from '@nestjs/common';

import {
  ASAAS_WEBHOOK_JOB_NAME,
  AsaasWebhookJobEnqueuer,
} from '~/modules/billing/application/gateways/asaas-webhook-job.enqueuer';
import { ProcessAsaasEventUseCase } from '~/modules/billing/application/use-cases/process-asaas-event/process-asaas-event.use-case';

@Injectable()
export class SyncAsaasWebhookJobEnqueuer extends AsaasWebhookJobEnqueuer {
  constructor(
    private readonly processAsaasEventUseCase: ProcessAsaasEventUseCase,
  ) {
    super();
  }

  async enqueue(webhookEventId: string): Promise<void> {
    await this.processAsaasEventUseCase.execute({ webhookEventId });
  }
}

export { ASAAS_WEBHOOK_JOB_NAME };
