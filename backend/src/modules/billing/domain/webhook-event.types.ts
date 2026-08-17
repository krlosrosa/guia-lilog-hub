export type WebhookEventStatus = 'RECEIVED' | 'PROCESSED' | 'FAILED';

export interface WebhookEventRecord {
  id: string;
  asaasEventId: string;
  eventType: string;
  payload: unknown;
  status: WebhookEventStatus;
  attempts: number;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}
