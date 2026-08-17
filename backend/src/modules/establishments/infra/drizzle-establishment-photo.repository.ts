import { Injectable } from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentPhotos } from '~/core/database/schema/establishment-photos.schema';
import {
  EstablishmentPhotoRepository,
  type EstablishmentPhoto,
} from '~/modules/establishments/domain/establishment-photo-repository.port';

@Injectable()
export class DrizzleEstablishmentPhotoRepository extends EstablishmentPhotoRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listByEstablishmentId(
    establishmentId: string,
  ): Promise<EstablishmentPhoto[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(establishmentPhotos)
      .where(eq(establishmentPhotos.establishmentId, establishmentId))
      .orderBy(asc(establishmentPhotos.sortOrder));

    return rows.map((row) => this.toPhoto(row));
  }

  async countByEstablishmentId(establishmentId: string): Promise<number> {
    const rows = await this.drizzleService.db
      .select({ count: sql<number>`count(*)::int` })
      .from(establishmentPhotos)
      .where(eq(establishmentPhotos.establishmentId, establishmentId));

    return rows[0]?.count ?? 0;
  }

  async findById(photoId: string): Promise<EstablishmentPhoto | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(establishmentPhotos)
      .where(eq(establishmentPhotos.id, photoId))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toPhoto(row);
  }

  async create(input: {
    establishmentId: string;
    storageKey: string;
    sortOrder: number;
  }): Promise<EstablishmentPhoto> {
    const rows = await this.drizzleService.db
      .insert(establishmentPhotos)
      .values({
        establishmentId: input.establishmentId,
        storageKey: input.storageKey,
        sortOrder: input.sortOrder,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Establishment photo insert returned no row');
    }

    return this.toPhoto(row);
  }

  async deleteById(photoId: string): Promise<void> {
    await this.drizzleService.db
      .delete(establishmentPhotos)
      .where(eq(establishmentPhotos.id, photoId));
  }

  private toPhoto(
    row: typeof establishmentPhotos.$inferSelect,
  ): EstablishmentPhoto {
    return {
      id: row.id,
      establishmentId: row.establishmentId,
      storageKey: row.storageKey,
      sortOrder: row.sortOrder,
      createdAt: row.createdAt,
    };
  }
}
