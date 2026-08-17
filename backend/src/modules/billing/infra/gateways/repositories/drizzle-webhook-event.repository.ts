import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { webhookEvents } from '~/core/database/schema/webhook-events.schema';
import {
  WebhookEventRepository,
  type CreateWebhookEventInput,
  type CreateWebhookEventResult,
} from '~/modules/billing/domain/webhook-event-repository.port';
import type { WebhookEventRecord } from '~/modules/billing/domain/webhook-event.types';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === '23505'
  );
}

@Injectable()
export class DrizzleWebhookEventRepository extends WebhookEventRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async createIfAbsent(
    input: CreateWebhookEventInput,
  ): Promise<CreateWebhookEventResult> {
    const existing = await this.findByAsaasEventId(input.asaasEventId);

    if (existing) {
      return { created: false, event: existing };
    }

    try {
      const rows = await this.drizzleService.db
        .insert(webhookEvents)
        .values({
          asaasEventId: input.asaasEventId,
          eventType: input.eventType,
          payload: input.payload,
          status: 'RECEIVED',
          attempts: 0,
        })
        .returning();

      const row = rows[0];
      if (!row) {
        throw new Error('Failed to persist webhook event');
      }

      return { created: true, event: toRecord(row) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const duplicate = await this.findByAsaasEventId(input.asaasEventId);
        if (duplicate) {
          return { created: false, event: duplicate };
        }
      }

      throw error;
    }
  }

  async findById(id: string): Promise<WebhookEventRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.id, id))
      .limit(1);

    const row = rows[0];
    return row ? toRecord(row) : null;
  }

  async markProcessed(id: string, attempts: number): Promise<void> {
    await this.drizzleService.db
      .update(webhookEvents)
      .set({
        status: 'PROCESSED',
        attempts,
        error: null,
        updatedAt: new Date(),
      })
      .where(eq(webhookEvents.id, id));
  }

  async markFailed(
    id: string,
    attempts: number,
    errorMessage: string,
  ): Promise<void> {
    await this.drizzleService.db
      .update(webhookEvents)
      .set({
        status: 'FAILED',
        attempts,
        error: errorMessage.slice(0, 2000),
        updatedAt: new Date(),
      })
      .where(eq(webhookEvents.id, id));
  }

  private async findByAsaasEventId(
    asaasEventId: string,
  ): Promise<WebhookEventRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.asaasEventId, asaasEventId))
      .limit(1);

    const row = rows[0];
    return row ? toRecord(row) : null;
  }
}

function toRecord(
  row: typeof webhookEvents.$inferSelect,
): WebhookEventRecord {
  return {
    id: row.id,
    asaasEventId: row.asaasEventId,
    eventType: row.eventType,
    payload: row.payload,
    status: row.status,
    attempts: row.attempts,
    error: row.error,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
