import { Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import {
  marketingAgentVersions,
  marketingAgents,
} from '~/core/database/schema/marketing-config.schema';
import {
  MarketingAgentRepository,
  MarketingAgentVersionRepository,
  type MarketingAgentListItem,
  type MarketingAgentRecord,
  type MarketingAgentVersionRecord,
  type SaveMarketingAgentInput,
} from '~/modules/marketing/domain/marketing-agent-repository.port';
import type {
  AgentOutputSchemaMeta,
  InterviewPolicy,
} from '~/modules/marketing/domain/marketing.types';

@Injectable()
export class DrizzleMarketingAgentRepository extends MarketingAgentRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listActive(): Promise<MarketingAgentListItem[]> {
    const rows = await this.drizzleService.db
      .select({
        id: marketingAgents.id,
        key: marketingAgents.key,
        displayName: marketingAgents.displayName,
        description: marketingAgents.description,
        icon: marketingAgents.icon,
        sortOrder: marketingAgents.sortOrder,
      })
      .from(marketingAgents)
      .where(
        and(
          eq(marketingAgents.isActive, true),
          isNull(marketingAgents.deletedAt),
        ),
      )
      .orderBy(asc(marketingAgents.sortOrder));

    return rows;
  }

  async findByKey(key: string): Promise<MarketingAgentRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingAgents)
      .where(
        and(eq(marketingAgents.key, key), isNull(marketingAgents.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toRecord(row);
  }

  async findById(id: string): Promise<MarketingAgentRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingAgents)
      .where(
        and(eq(marketingAgents.id, id), isNull(marketingAgents.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toRecord(row);
  }

  async listAll(): Promise<MarketingAgentRecord[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingAgents)
      .where(isNull(marketingAgents.deletedAt))
      .orderBy(asc(marketingAgents.sortOrder));

    return Promise.all(rows.map((row) => this.toRecord(row)));
  }

  async save(input: SaveMarketingAgentInput): Promise<MarketingAgentRecord> {
    if (input.id) {
      const [row] = await this.drizzleService.db
        .update(marketingAgents)
        .set({
          key: input.key,
          displayName: input.displayName,
          description: input.description,
          icon: input.icon,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          updatedAt: new Date(),
        })
        .where(eq(marketingAgents.id, input.id))
        .returning();

      return this.toRecord(row);
    }

    const [row] = await this.drizzleService.db
      .insert(marketingAgents)
      .values({
        key: input.key,
        displayName: input.displayName,
        description: input.description,
        icon: input.icon,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      })
      .returning();

    return this.toRecord(row);
  }

  async updateSortOrders(
    updates: Array<{ id: string; sortOrder: number }>,
  ): Promise<void> {
    await this.drizzleService.db.transaction(async (tx) => {
      for (const update of updates) {
        await tx
          .update(marketingAgents)
          .set({ sortOrder: update.sortOrder, updatedAt: new Date() })
          .where(eq(marketingAgents.id, update.id));
      }
    });
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    await this.drizzleService.db
      .update(marketingAgents)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(marketingAgents.id, id));
  }

  private async toRecord(
    row: typeof marketingAgents.$inferSelect,
  ): Promise<MarketingAgentRecord> {
    const activeVersion = await this.drizzleService.db
      .select({ id: marketingAgentVersions.id })
      .from(marketingAgentVersions)
      .where(
        and(
          eq(marketingAgentVersions.agentId, row.id),
          eq(marketingAgentVersions.isActive, true),
        ),
      )
      .limit(1);

    return {
      id: row.id,
      key: row.key,
      displayName: row.displayName,
      description: row.description,
      icon: row.icon,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      activeVersionId: activeVersion[0]?.id ?? null,
    };
  }
}

@Injectable()
export class DrizzleMarketingAgentVersionRepository extends MarketingAgentVersionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findActiveByAgentId(
    agentId: string,
  ): Promise<MarketingAgentVersionRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingAgentVersions)
      .where(
        and(
          eq(marketingAgentVersions.agentId, agentId),
          eq(marketingAgentVersions.isActive, true),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async findById(id: string): Promise<MarketingAgentVersionRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingAgentVersions)
      .where(eq(marketingAgentVersions.id, id))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async getNextVersionNumber(agentId: string): Promise<number> {
    const rows = await this.drizzleService.db
      .select({
        maxVersion: sql<number>`coalesce(max(${marketingAgentVersions.version}), 0)`,
      })
      .from(marketingAgentVersions)
      .where(eq(marketingAgentVersions.agentId, agentId));

    return (rows[0]?.maxVersion ?? 0) + 1;
  }

  async create(input: {
    agentId: string;
    version: number;
    instructions: string;
    interviewPolicy: InterviewPolicy;
    outputSchema: AgentOutputSchemaMeta;
    isActive: boolean;
  }): Promise<MarketingAgentVersionRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingAgentVersions)
      .values({
        agentId: input.agentId,
        version: input.version,
        instructions: input.instructions,
        interviewPolicy: input.interviewPolicy,
        outputSchema: input.outputSchema,
        isActive: input.isActive,
      })
      .returning();

    return this.toRecord(row);
  }

  async deactivateAllForAgent(agentId: string): Promise<void> {
    await this.drizzleService.db
      .update(marketingAgentVersions)
      .set({ isActive: false })
      .where(eq(marketingAgentVersions.agentId, agentId));
  }

  async activateVersion(versionId: string, agentId: string): Promise<void> {
    await this.drizzleService.db.transaction(async (tx) => {
      await tx
        .update(marketingAgentVersions)
        .set({ isActive: false })
        .where(eq(marketingAgentVersions.agentId, agentId));

      await tx
        .update(marketingAgentVersions)
        .set({ isActive: true })
        .where(eq(marketingAgentVersions.id, versionId));
    });
  }

  private toRecord(
    row: typeof marketingAgentVersions.$inferSelect,
  ): MarketingAgentVersionRecord {
    return {
      id: row.id,
      agentId: row.agentId,
      version: row.version,
      instructions: row.instructions,
      interviewPolicy: row.interviewPolicy as InterviewPolicy,
      outputSchema: row.outputSchema as AgentOutputSchemaMeta,
      isActive: row.isActive,
    };
  }
}
