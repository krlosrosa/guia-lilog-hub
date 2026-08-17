import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { marketingOnboardingSessions } from '~/core/database/schema/marketing-franchisee.schema';
import {
  MarketingOnboardingSessionRepository,
  type MarketingOnboardingSessionRecord,
} from '~/modules/marketing/domain/marketing-onboarding-session-repository.port';
import type {
  OnboardingAnswer,
  OnboardingQuestion,
  OnboardingSessionStatus,
} from '~/modules/marketing/domain/marketing.types';

@Injectable()
export class DrizzleMarketingOnboardingSessionRepository extends MarketingOnboardingSessionRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<MarketingOnboardingSessionRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(marketingOnboardingSessions)
      .where(eq(marketingOnboardingSessions.id, id))
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async create(input: {
    franchiseeId: string;
    agentId: string;
    agentVersionId: string;
  }): Promise<MarketingOnboardingSessionRecord> {
    const [row] = await this.drizzleService.db
      .insert(marketingOnboardingSessions)
      .values({
        franchiseeId: input.franchiseeId,
        agentId: input.agentId,
        agentVersionId: input.agentVersionId,
        answers: [],
        status: 'IN_PROGRESS',
      })
      .returning();

    return this.toRecord(row);
  }

  async update(
    id: string,
    input: Partial<{
      answers: OnboardingAnswer[];
      pendingQuestion: OnboardingQuestion | null;
      directInstruction: string | null;
      status: OnboardingSessionStatus;
      campaignId: string | null;
    }>,
  ): Promise<MarketingOnboardingSessionRecord> {
    const [row] = await this.drizzleService.db
      .update(marketingOnboardingSessions)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(marketingOnboardingSessions.id, id))
      .returning();

    return this.toRecord(row);
  }

  private toRecord(
    row: typeof marketingOnboardingSessions.$inferSelect,
  ): MarketingOnboardingSessionRecord {
    return {
      id: row.id,
      franchiseeId: row.franchiseeId,
      agentId: row.agentId,
      agentVersionId: row.agentVersionId,
      campaignId: row.campaignId,
      answers: row.answers as OnboardingAnswer[],
      pendingQuestion: (row.pendingQuestion as OnboardingQuestion | null) ?? null,
      directInstruction: row.directInstruction,
      status: row.status as OnboardingSessionStatus,
    };
  }
}
