import { Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { handleDbError } from '~/core/database/handle-db-error';
import { cinemas } from '~/core/database/schema/cinema.schema';
import {
  CinemaRepository,
  type CinemaRecord,
  type CreateCinemaInput,
} from '~/modules/cinema-agenda/domain/cinema-repository.port';

@Injectable()
export class DrizzleCinemaRepository extends CinemaRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async create(input: CreateCinemaInput): Promise<CinemaRecord> {
    try {
      const [row] = await this.drizzleService.db
        .insert(cinemas)
        .values({
          cityId: input.cityId,
          establishmentId: input.establishmentId ?? null,
          name: input.name,
          addressLine: input.addressLine ?? null,
          programmingUrl: input.programmingUrl ?? null,
        })
        .returning();

      return this.toRecord(row);
    } catch (error) {
      handleDbError(error);
    }
  }

  async findById(id: string, cityId: string): Promise<CinemaRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cinemas)
      .where(
        and(
          eq(cinemas.id, id),
          eq(cinemas.cityId, cityId),
          isNull(cinemas.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async findByCityAndName(
    cityId: string,
    name: string,
  ): Promise<CinemaRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cinemas)
      .where(
        and(
          eq(cinemas.cityId, cityId),
          isNull(cinemas.deletedAt),
          sql`lower(${cinemas.name}) = lower(${name})`,
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async listByCity(cityId: string): Promise<CinemaRecord[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(cinemas)
      .where(and(eq(cinemas.cityId, cityId), isNull(cinemas.deletedAt)))
      .orderBy(asc(cinemas.name));

    return rows.map((row) => this.toRecord(row));
  }

  private toRecord(row: typeof cinemas.$inferSelect): CinemaRecord {
    return {
      id: row.id,
      cityId: row.cityId,
      establishmentId: row.establishmentId,
      name: row.name,
      addressLine: row.addressLine,
      programmingUrl: row.programmingUrl,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
