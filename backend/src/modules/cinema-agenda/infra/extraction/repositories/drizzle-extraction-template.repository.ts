import { Injectable, Logger } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { handleDbError } from '~/core/database/handle-db-error';
import {
  cinemas,
  extractionTemplates,
} from '~/core/database/schema/cinema.schema';
import {
  ExtractionTemplateRepository,
  type CreateExtractionTemplateInput,
  type ExtractionTemplateRecord,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { parseExtractionTemplateDefinition } from '~/modules/cinema-agenda/domain/extraction/extraction-template.types';

@Injectable()
export class DrizzleExtractionTemplateRepository extends ExtractionTemplateRepository {
  private readonly logger = new Logger(DrizzleExtractionTemplateRepository.name);

  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findActiveByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(extractionTemplates)
      .where(
        and(
          eq(extractionTemplates.cinemaId, cinemaId),
          eq(extractionTemplates.status, 'ACTIVE'),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toValidatedRecord(row);
  }

  async findActiveByCinemaIdForCity(
    cinemaId: string,
    cityId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const rows = await this.drizzleService.db
      .select({ template: extractionTemplates })
      .from(extractionTemplates)
      .innerJoin(cinemas, eq(extractionTemplates.cinemaId, cinemas.id))
      .where(
        and(
          eq(extractionTemplates.cinemaId, cinemaId),
          eq(extractionTemplates.status, 'ACTIVE'),
          eq(cinemas.cityId, cityId),
        ),
      )
      .limit(1);

    const row = rows[0]?.template;
    if (!row) {
      return null;
    }

    return this.toValidatedRecord(row);
  }

  async findProposedByCinemaId(
    cinemaId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(extractionTemplates)
      .where(
        and(
          eq(extractionTemplates.cinemaId, cinemaId),
          eq(extractionTemplates.status, 'PROPOSED'),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toValidatedRecord(row);
  }

  async findProposedByCinemaIdForCity(
    cinemaId: string,
    cityId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const rows = await this.drizzleService.db
      .select({ template: extractionTemplates })
      .from(extractionTemplates)
      .innerJoin(cinemas, eq(extractionTemplates.cinemaId, cinemas.id))
      .where(
        and(
          eq(extractionTemplates.cinemaId, cinemaId),
          eq(extractionTemplates.status, 'PROPOSED'),
          eq(cinemas.cityId, cityId),
        ),
      )
      .limit(1);

    const row = rows[0]?.template;
    if (!row) {
      return null;
    }

    return this.toValidatedRecord(row);
  }

  async findProposedByInducedRunId(
    runId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(extractionTemplates)
      .where(
        and(
          eq(extractionTemplates.inducedFromRunId, runId),
          eq(extractionTemplates.status, 'PROPOSED'),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toValidatedRecord(row);
  }

  async createProposedVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord> {
    const definition = parseExtractionTemplateDefinition(input.definition);

    try {
      return await this.drizzleService.db.transaction(async (tx) => {
        const [current] = await tx
          .select({ version: extractionTemplates.version })
          .from(extractionTemplates)
          .where(eq(extractionTemplates.cinemaId, input.cinemaId))
          .orderBy(desc(extractionTemplates.version))
          .limit(1);

        const nextVersion = (current?.version ?? 0) + 1;
        const now = new Date();

        await tx
          .update(extractionTemplates)
          .set({
            status: 'SUPERSEDED',
            updatedAt: now,
          })
          .where(
            and(
              eq(extractionTemplates.cinemaId, input.cinemaId),
              eq(extractionTemplates.status, 'PROPOSED'),
            ),
          );

        const [row] = await tx
          .insert(extractionTemplates)
          .values({
            cinemaId: input.cinemaId,
            host: input.host,
            version: nextVersion,
            status: 'PROPOSED',
            definition,
            inducedFromRunId: input.inducedFromRunId ?? null,
            selfCheckScore: input.selfCheckScore.toFixed(3),
            proposedAt: now,
            proposedFilmsCount: input.proposedFilmsCount ?? null,
            proposedSessionsCount: input.proposedSessionsCount ?? null,
          })
          .returning();

        return this.toRecord(row, definition);
      });
    } catch (error) {
      handleDbError(error);
    }
  }

  async activateProposed(
    cinemaId: string,
    templateId: string,
    approvedByUserId: string,
  ): Promise<ExtractionTemplateRecord | null> {
    try {
      return await this.drizzleService.db.transaction(async (tx) => {
        const [candidate] = await tx
          .select()
          .from(extractionTemplates)
          .where(
            and(
              eq(extractionTemplates.id, templateId),
              eq(extractionTemplates.cinemaId, cinemaId),
              eq(extractionTemplates.status, 'PROPOSED'),
            ),
          )
          .limit(1);

        if (!candidate) {
          return null;
        }

        const definition = parseExtractionTemplateDefinition(candidate.definition);
        const now = new Date();

        await tx
          .update(extractionTemplates)
          .set({
            status: 'SUPERSEDED',
            updatedAt: now,
          })
          .where(
            and(
              eq(extractionTemplates.cinemaId, cinemaId),
              eq(extractionTemplates.status, 'ACTIVE'),
            ),
          );

        const [activated] = await tx
          .update(extractionTemplates)
          .set({
            status: 'ACTIVE',
            approvedAt: now,
            approvedByUserId,
            updatedAt: now,
          })
          .where(eq(extractionTemplates.id, templateId))
          .returning();

        return this.toRecord(activated!, definition);
      });
    } catch (error) {
      handleDbError(error);
    }
  }

  async rejectProposed(
    cinemaId: string,
    templateId: string,
    rejectedByUserId: string,
  ): Promise<void> {
    try {
      const now = new Date();
      await this.drizzleService.db
        .update(extractionTemplates)
        .set({
          status: 'REJECTED',
          rejectedAt: now,
          rejectedByUserId,
          updatedAt: now,
        })
        .where(
          and(
            eq(extractionTemplates.id, templateId),
            eq(extractionTemplates.cinemaId, cinemaId),
            eq(extractionTemplates.status, 'PROPOSED'),
          ),
        );
    } catch (error) {
      handleDbError(error);
    }
  }

  async createActiveVersion(
    input: CreateExtractionTemplateInput,
  ): Promise<ExtractionTemplateRecord> {
    const definition = parseExtractionTemplateDefinition(input.definition);

    try {
      return await this.drizzleService.db.transaction(async (tx) => {
        const [current] = await tx
          .select({ version: extractionTemplates.version })
          .from(extractionTemplates)
          .where(eq(extractionTemplates.cinemaId, input.cinemaId))
          .orderBy(desc(extractionTemplates.version))
          .limit(1);

        const nextVersion = (current?.version ?? 0) + 1;
        const now = new Date();

        await tx
          .update(extractionTemplates)
          .set({
            status: 'SUPERSEDED',
            updatedAt: now,
          })
          .where(
            and(
              eq(extractionTemplates.cinemaId, input.cinemaId),
              eq(extractionTemplates.status, 'ACTIVE'),
            ),
          );

        const [row] = await tx
          .insert(extractionTemplates)
          .values({
            cinemaId: input.cinemaId,
            host: input.host,
            version: nextVersion,
            status: 'ACTIVE',
            definition,
            inducedFromRunId: input.inducedFromRunId ?? null,
            selfCheckScore: input.selfCheckScore.toFixed(3),
          })
          .returning();

        return this.toRecord(row, definition);
      });
    } catch (error) {
      handleDbError(error);
    }
  }

  async rejectActive(cinemaId: string): Promise<void> {
    try {
      const now = new Date();
      await this.drizzleService.db
        .update(extractionTemplates)
        .set({
          status: 'REJECTED',
          updatedAt: now,
        })
        .where(
          and(
            eq(extractionTemplates.cinemaId, cinemaId),
            eq(extractionTemplates.status, 'ACTIVE'),
          ),
        );
    } catch (error) {
      handleDbError(error);
    }
  }

  async recordSuccess(cinemaId: string, version: number): Promise<void> {
    try {
      const now = new Date();
      await this.drizzleService.db
        .update(extractionTemplates)
        .set({
          successCount: sql`${extractionTemplates.successCount} + 1`,
          lastUsedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(extractionTemplates.cinemaId, cinemaId),
            eq(extractionTemplates.version, version),
          ),
        );
    } catch (error) {
      handleDbError(error);
    }
  }

  async recordFailure(cinemaId: string, version: number): Promise<void> {
    try {
      const now = new Date();
      await this.drizzleService.db
        .update(extractionTemplates)
        .set({
          failureCount: sql`${extractionTemplates.failureCount} + 1`,
          lastUsedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(extractionTemplates.cinemaId, cinemaId),
            eq(extractionTemplates.version, version),
          ),
        );
    } catch (error) {
      handleDbError(error);
    }
  }

  private async toValidatedRecord(
    row: typeof extractionTemplates.$inferSelect,
  ): Promise<ExtractionTemplateRecord | null> {
    try {
      const definition = parseExtractionTemplateDefinition(row.definition);
      return this.toRecord(row, definition);
    } catch (error) {
      this.logger.warn(
        `Rejecting invalid active template for cinema ${row.cinemaId}: ${
          error instanceof Error ? error.message : 'invalid definition'
        }`,
      );
      if (row.status === 'ACTIVE') {
        await this.rejectActive(row.cinemaId);
      }
      return null;
    }
  }

  private toRecord(
    row: typeof extractionTemplates.$inferSelect,
    definition: ExtractionTemplateRecord['definition'],
  ): ExtractionTemplateRecord {
    return {
      id: row.id,
      cinemaId: row.cinemaId,
      host: row.host,
      version: row.version,
      status: row.status,
      definition,
      inducedFromRunId: row.inducedFromRunId,
      selfCheckScore: Number(row.selfCheckScore),
      successCount: row.successCount,
      failureCount: row.failureCount,
      lastUsedAt: row.lastUsedAt,
      proposedAt: row.proposedAt,
      approvedAt: row.approvedAt,
      approvedByUserId: row.approvedByUserId,
      rejectedAt: row.rejectedAt,
      rejectedByUserId: row.rejectedByUserId,
      proposedFilmsCount: row.proposedFilmsCount,
      proposedSessionsCount: row.proposedSessionsCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
