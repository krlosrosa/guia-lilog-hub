import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { EstablishmentOwnerRepository } from '~/modules/establishment-owners/domain/establishment-owner-repository.port';
import { EstablishmentOwner } from '~/modules/establishment-owners/domain/establishment-owner.entity';

@Injectable()
export class DrizzleEstablishmentOwnerRepository extends EstablishmentOwnerRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByUserId(userId: string): Promise<EstablishmentOwner | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(establishmentOwners)
      .where(
        and(
          eq(establishmentOwners.userId, userId),
          isNull(establishmentOwners.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async save(owner: EstablishmentOwner): Promise<EstablishmentOwner> {
    const existing = await this.findByUserId(owner.userId);

    const rowValues = {
      name: owner.name,
      phone: owner.phone,
      isActive: owner.isActive,
      updatedAt: owner.updatedAt,
      deletedAt: owner.deletedAt,
    };

    if (existing) {
      const rows = await this.drizzleService.db
        .update(establishmentOwners)
        .set(rowValues)
        .where(eq(establishmentOwners.id, owner.id))
        .returning();

      const row = rows[0];
      if (!row) {
        throw new Error('Establishment owner update returned no row');
      }

      return this.toEntity(row);
    }

    const rows = await this.drizzleService.db
      .insert(establishmentOwners)
      .values({
        id: owner.id,
        userId: owner.userId,
        ...rowValues,
        createdAt: owner.createdAt,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Establishment owner insert returned no row');
    }

    return this.toEntity(row);
  }

  private toEntity(
    row: typeof establishmentOwners.$inferSelect,
  ): EstablishmentOwner {
    return new EstablishmentOwner({
      id: row.id,
      userId: row.userId,
      name: row.name,
      phone: row.phone,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }
}

