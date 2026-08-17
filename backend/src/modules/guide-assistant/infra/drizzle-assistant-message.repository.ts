import { Injectable } from '@nestjs/common';
import { and, asc, count, eq, gt } from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { assistantMessages } from '~/core/database/schema/assistant-messages.schema';
import {
  AssistantMessageRepository,
  type AppendAssistantMessageInput,
  type AssistantMessageRecord,
  type ListAssistantMessagesQuery,
} from '~/modules/guide-assistant/domain/assistant-message-repository.port';

type AssistantMessageRow = typeof assistantMessages.$inferSelect;

@Injectable()
export class DrizzleAssistantMessageRepository extends AssistantMessageRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async append(input: AppendAssistantMessageInput): Promise<AssistantMessageRecord> {
    const [row] = await this.drizzleService.db
      .insert(assistantMessages)
      .values({
        conversationId: input.conversationId,
        role: input.role,
        text: input.text,
        suggestedEstablishmentIds: input.suggestedEstablishmentIds ?? [],
        isFallback: input.isFallback ?? false,
        providerMessageId: input.providerMessageId ?? null,
      })
      .returning();

    return this.toRecord(row);
  }

  async existsByProviderMessageId(
    providerMessageId: string,
  ): Promise<boolean> {
    const [row] = await this.drizzleService.db
      .select({ id: assistantMessages.id })
      .from(assistantMessages)
      .where(eq(assistantMessages.providerMessageId, providerMessageId))
      .limit(1);

    return row != null;
  }

  async findTurnByProviderMessageId(providerMessageId: string): Promise<{
    conversationId: string;
    assistantMessage: AssistantMessageRecord;
  } | null> {
    const [userMessage] = await this.drizzleService.db
      .select()
      .from(assistantMessages)
      .where(eq(assistantMessages.providerMessageId, providerMessageId))
      .limit(1);

    if (!userMessage) {
      return null;
    }

    const [assistantMessage] = await this.drizzleService.db
      .select()
      .from(assistantMessages)
      .where(
        and(
          eq(assistantMessages.conversationId, userMessage.conversationId),
          eq(assistantMessages.role, 'ASSISTANT'),
          gt(assistantMessages.createdAt, userMessage.createdAt),
        ),
      )
      .orderBy(asc(assistantMessages.createdAt))
      .limit(1);

    if (!assistantMessage) {
      return null;
    }

    return {
      conversationId: userMessage.conversationId,
      assistantMessage: this.toRecord(assistantMessage),
    };
  }

  async listByConversation(query: ListAssistantMessagesQuery) {
    const conditions = eq(
      assistantMessages.conversationId,
      query.conversationId,
    );

    const [totalRow] = await this.drizzleService.db
      .select({ total: count() })
      .from(assistantMessages)
      .where(conditions);

    const rows = await this.drizzleService.db
      .select()
      .from(assistantMessages)
      .where(conditions)
      .orderBy(asc(assistantMessages.createdAt))
      .limit(query.limit)
      .offset(calculateSkip(query.page, query.limit));

    return buildPaginatedResult(
      rows.map((row) => this.toRecord(row)),
      Number(totalRow?.total ?? 0),
      query.page,
      query.limit,
    );
  }

  private toRecord(row: AssistantMessageRow): AssistantMessageRecord {
    return {
      id: row.id,
      conversationId: row.conversationId,
      role: row.role,
      text: row.text,
      suggestedEstablishmentIds: row.suggestedEstablishmentIds as string[],
      isFallback: row.isFallback,
      providerMessageId: row.providerMessageId,
      createdAt: row.createdAt,
    };
  }
}
