import type { WebhookEventRecord } from '~/modules/billing/domain/webhook-event.types';

export interface CreateWebhookEventInput {
  asaasEventId: string;
  eventType: string;
  payload: unknown;
}

export interface CreateWebhookEventResult {
  created: boolean;
  event: WebhookEventRecord;
}

export abstract class WebhookEventRepository {
  abstract createIfAbsent(
    input: CreateWebhookEventInput,
  ): Promise<CreateWebhookEventResult>;

  abstract findById(id: string): Promise<WebhookEventRecord | null>;

  abstract markProcessed(id: string, attempts: number): Promise<void>;

  abstract markFailed(
    id: string,
    attempts: number,
    errorMessage: string,
  ): Promise<void>;
}
