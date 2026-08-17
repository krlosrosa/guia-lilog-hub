import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { users } from '~/core/database/schema/users.schema';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import {
  User,
  type AuthProvider,
  type UserRole,
} from '~/modules/auth/domain/user.entity';

@Injectable()
export class DrizzleUserRepository extends UserRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findById(id: string): Promise<User | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async save(user: User): Promise<User> {
    const existing = await this.findById(user.id);

    const rowValues = {
      email: user.email.toString(),
      passwordHash: user.passwordHash,
      authProvider: user.authProvider,
      externalId: user.externalId,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt,
    };

    if (existing) {
      const rows = await this.drizzleService.db
        .update(users)
        .set(rowValues)
        .where(eq(users.id, user.id))
        .returning();

      const row = rows[0];
      if (!row) {
        throw new Error('User update returned no row');
      }

      return this.toEntity(row);
    }

    const rows = await this.drizzleService.db
      .insert(users)
      .values({
        id: user.id,
        ...rowValues,
        createdAt: user.createdAt,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('User insert returned no row');
    }

    return this.toEntity(row);
  }

  private toEntity(row: typeof users.$inferSelect): User {
    return new User({
      id: row.id,
      email: row.email,
      passwordHash: row.passwordHash,
      authProvider: row.authProvider as AuthProvider,
      externalId: row.externalId,
      role: row.role as UserRole,
      mustChangePassword: row.mustChangePassword,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }
}
