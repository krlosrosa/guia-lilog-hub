export abstract class AsaasWebhookJobEnqueuer {
  abstract enqueue(webhookEventId: string): Promise<void>;
}

export const ASAAS_WEBHOOK_JOB_NAME = 'process-asaas-event';
