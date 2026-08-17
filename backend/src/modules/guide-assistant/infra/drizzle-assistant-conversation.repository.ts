import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { assistantConversations } from '~/core/database/schema/assistant-conversations.schema';
import {
  AssistantConversationRepository,
  type AssistantConversationRecord,
  type CreateAssistantConversationInput,
} from '~/modules/guide-assistant/domain/assistant-conversation-repository.port';

type AssistantConversationRow = typeof assistantConversations.$inferSelect;

@Injectable()
export class DrizzleAssistantConversationRepository extends AssistantConversationRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findActive(
    channelId: string | null,
    senderRef: string,
  ): Promise<AssistantConversationRecord | null> {
    const channelCondition =
      channelId == null
        ? isNull(assistantConversations.channelId)
        : eq(assistantConversations.channelId, channelId);

    const rows = await this.drizzleService.db
      .select()
      .from(assistantConversations)
      .where(
        and(
          channelCondition,
          eq(assistantConversations.senderRef, senderRef),
          eq(assistantConversations.status, 'ACTIVE'),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async findById(id: string): Promise<AssistantConversationRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(assistantConversations)
      .where(eq(assistantConversations.id, id))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async create(
    input: CreateAssistantConversationInput,
  ): Promise<AssistantConversationRecord> {
    const [row] = await this.drizzleService.db
      .insert(assistantConversations)
      .values({
        cityId: input.cityId,
        channelId: input.channelId,
        senderRef: input.senderRef,
        status: 'ACTIVE',
      })
      .returning();

    return this.toRecord(row);
  }

  async touchActivity(conversationId: string): Promise<void> {
    await this.drizzleService.db
      .update(assistantConversations)
      .set({ lastActivityAt: new Date() })
      .where(eq(assistantConversations.id, conversationId));
  }

  async expire(conversationId: string): Promise<void> {
    await this.drizzleService.db
      .update(assistantConversations)
      .set({ status: 'EXPIRED' })
      .where(eq(assistantConversations.id, conversationId));
  }

  private toRecord(row: AssistantConversationRow): AssistantConversationRecord {
    return {
      id: row.id,
      cityId: row.cityId,
      channelId: row.channelId,
      senderRef: row.senderRef,
      status: row.status,
      startedAt: row.startedAt,
      lastActivityAt: row.lastActivityAt,
    };
  }
}
