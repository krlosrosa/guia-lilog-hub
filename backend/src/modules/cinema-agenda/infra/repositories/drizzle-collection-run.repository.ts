import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { handleDbError } from '~/core/database/handle-db-error';
import {
  cinemas,
  collectionRuns,
} from '~/core/database/schema/cinema.schema';
import {
  CollectionRunRepository,
  type CollectionRunCounts,
  type CollectionRunRecord,
  type CollectionRunWorkerRecord,
  type CreateCollectionRunInput,
} from '~/modules/cinema-agenda/domain/collection-run-repository.port';

@Injectable()
export class DrizzleCollectionRunRepository extends CollectionRunRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async create(input: CreateCollectionRunInput): Promise<CollectionRunRecord> {
    try {
      const [row] = await this.drizzleService.db
        .insert(collectionRuns)
        .values({
          cinemaId: input.cinemaId,
          weekStart: input.weekStart,
          sourceUrl: input.sourceUrl,
          forceAi: input.forceAi ?? false,
        })
        .returning();

      return this.toRecord(row);
    } catch (error) {
      handleDbError(error);
    }
  }

  async findByIdForWorker(id: string): Promise<CollectionRunWorkerRecord | null> {
    const rows = await this.drizzleService.db
      .select({
        run: collectionRuns,
        cityId: cinemas.cityId,
      })
      .from(collectionRuns)
      .innerJoin(cinemas, eq(collectionRuns.cinemaId, cinemas.id))
      .where(eq(collectionRuns.id, id))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      ...this.toRecord(row.run),
      cityId: row.cityId,
    };
  }

  async findById(
    id: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null> {
    const rows = await this.drizzleService.db
      .select({ run: collectionRuns })
      .from(collectionRuns)
      .innerJoin(cinemas, eq(collectionRuns.cinemaId, cinemas.id))
      .where(
        and(
          eq(collectionRuns.id, id),
          eq(cinemas.cityId, cityId),
          isNull(cinemas.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0]?.run;
    return row ? this.toRecord(row) : null;
  }

  async findLatestByCinema(
    cinemaId: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null> {
    const rows = await this.drizzleService.db
      .select({ run: collectionRuns })
      .from(collectionRuns)
      .innerJoin(cinemas, eq(collectionRuns.cinemaId, cinemas.id))
      .where(
        and(
          eq(collectionRuns.cinemaId, cinemaId),
          eq(cinemas.cityId, cityId),
          isNull(cinemas.deletedAt),
        ),
      )
      .orderBy(desc(collectionRuns.createdAt))
      .limit(1);

    const row = rows[0]?.run;
    return row ? this.toRecord(row) : null;
  }

  async markRunning(
    id: string,
    cinemaId: string,
  ): Promise<CollectionRunRecord | null> {
    try {
      const now = new Date();
      const rows = await this.drizzleService.db
        .update(collectionRuns)
        .set({
          status: 'RUNNING',
          startedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(collectionRuns.id, id), eq(collectionRuns.cinemaId, cinemaId)),
        )
        .returning();

      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch (error) {
      handleDbError(error);
    }
  }

  async markSucceeded(
    id: string,
    cinemaId: string,
    payload: unknown,
    counts: CollectionRunCounts,
    telemetry?: { extractionLayer: string; templateVersion?: number | null },
  ): Promise<CollectionRunRecord | null> {
    try {
      const now = new Date();
      const rows = await this.drizzleService.db
        .update(collectionRuns)
        .set({
          status: 'SUCCEEDED',
          payload,
          filmsCount: counts.filmsCount,
          sessionsCount: counts.sessionsCount,
          extractionLayer: telemetry?.extractionLayer ?? null,
          templateVersion: telemetry?.templateVersion ?? null,
          finishedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(collectionRuns.id, id), eq(collectionRuns.cinemaId, cinemaId)),
        )
        .returning();

      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch (error) {
      handleDbError(error);
    }
  }

  async markFailed(
    id: string,
    cinemaId: string,
    reason: string,
  ): Promise<CollectionRunRecord | null> {
    try {
      const now = new Date();
      const rows = await this.drizzleService.db
        .update(collectionRuns)
        .set({
          status: 'FAILED',
          failureReason: reason,
          finishedAt: now,
          updatedAt: now,
        })
        .where(
          and(eq(collectionRuns.id, id), eq(collectionRuns.cinemaId, cinemaId)),
        )
        .returning();

      const row = rows[0];
      return row ? this.toRecord(row) : null;
    } catch (error) {
      handleDbError(error);
    }
  }

  private toRecord(row: typeof collectionRuns.$inferSelect): CollectionRunRecord {
    return {
      id: row.id,
      cinemaId: row.cinemaId,
      weekStart: row.weekStart,
      sourceUrl: row.sourceUrl,
      status: row.status,
      failureReason: row.failureReason,
      filmsCount: row.filmsCount,
      sessionsCount: row.sessionsCount,
      extractionLayer: row.extractionLayer,
      templateVersion: row.templateVersion,
      forceAi: row.forceAi,
      payload: row.payload,
      startedAt: row.startedAt,
      finishedAt: row.finishedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
