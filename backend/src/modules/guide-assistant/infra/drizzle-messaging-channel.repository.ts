import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { messagingChannels } from '~/core/database/schema/assistant-channels.schema';
import {
  MessagingChannelRepository,
  type CreateMessagingChannelInput,
  type MessagingChannelRecord,
  type UpsertMessagingChannelInput,
} from '~/modules/guide-assistant/domain/messaging-channel-repository.port';

type MessagingChannelRow = typeof messagingChannels.$inferSelect;

@Injectable()
export class DrizzleMessagingChannelRepository extends MessagingChannelRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByCityId(cityId: string): Promise<MessagingChannelRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(messagingChannels)
      .where(
        and(
          eq(messagingChannels.cityId, cityId),
          isNull(messagingChannels.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async findByExternalId(
    externalId: string,
  ): Promise<MessagingChannelRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(messagingChannels)
      .where(
        and(
          eq(messagingChannels.externalId, externalId),
          isNull(messagingChannels.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async create(
    input: CreateMessagingChannelInput,
  ): Promise<MessagingChannelRecord> {
    const [row] = await this.drizzleService.db
      .insert(messagingChannels)
      .values({
        cityId: input.cityId,
        provider: input.provider,
        externalId: input.externalId,
        credentials: input.credentials ?? {},
        isActive: input.isActive ?? true,
      })
      .returning();

    return this.toRecord(row);
  }

  async upsert(
    input: UpsertMessagingChannelInput,
  ): Promise<MessagingChannelRecord> {
    const now = new Date();

    const [row] = await this.drizzleService.db
      .insert(messagingChannels)
      .values({
        cityId: input.cityId,
        provider: input.provider,
        externalId: input.externalId,
        credentials: input.credentials ?? {},
        isActive: input.isActive ?? true,
      })
      .onConflictDoUpdate({
        target: messagingChannels.cityId,
        set: {
          provider: input.provider,
          externalId: input.externalId,
          credentials: input.credentials ?? {},
          isActive: input.isActive ?? true,
          deletedAt: null,
          updatedAt: now,
        },
      })
      .returning();

    return this.toRecord(row);
  }

  private toRecord(row: MessagingChannelRow): MessagingChannelRecord {
    return {
      id: row.id,
      cityId: row.cityId,
      provider: row.provider,
      externalId: row.externalId,
      credentials: row.credentials as Record<string, unknown>,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    };
  }
}
