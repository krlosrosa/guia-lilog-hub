import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { AsaasWebhookJobEnqueuer } from '~/modules/billing/application/gateways/asaas-webhook-job.enqueuer';
import type { AsaasWebhookBody } from '~/modules/billing/application/gateways/asaas-webhook.types';
import { WebhookEventRepository } from '~/modules/billing/domain/webhook-event-repository.port';

export interface IngestAsaasWebhookInput {
  body: AsaasWebhookBody;
}

export interface IngestAsaasWebhookOutput {
  accepted: true;
  duplicate: boolean;
}

@Injectable()
export class IngestAsaasWebhookUseCase extends AbstractUseCase<
  IngestAsaasWebhookInput,
  IngestAsaasWebhookOutput
> {
  constructor(
    private readonly webhookEventRepository: WebhookEventRepository,
    private readonly asaasWebhookJobEnqueuer: AsaasWebhookJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: IngestAsaasWebhookInput,
  ): Promise<IngestAsaasWebhookOutput> {
    const { body } = input;

    const result = await this.webhookEventRepository.createIfAbsent({
      asaasEventId: body.id,
      eventType: body.event,
      payload: body,
    });

    if (!result.created) {
      return { accepted: true, duplicate: true };
    }

    await this.asaasWebhookJobEnqueuer.enqueue(result.event.id);

    return { accepted: true, duplicate: false };
  }
}
