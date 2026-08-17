import { Injectable } from '@nestjs/common';
import {
  and,
  eq,
  exists,
  ilike,
  isNull,
  ne,
  sql,
  type SQL,
} from 'drizzle-orm';

import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { cities } from '~/core/database/schema/cities.schema';
import {
  franchiseeCities,
  franchisees,
} from '~/core/database/schema/franchisees.schema';
import { users } from '~/core/database/schema/users.schema';
import {
  FranchiseeRepository,
  type ActiveFranchiseeByCityDto,
  type FranchiseeCityDto,
  type FranchiseeListItem,
  type FranchiseeWalletPendencyDto,
  type ListFranchiseesQuery,
  type ListFranchiseesResult,
} from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';

@Injectable()
export class DrizzleFranchiseeRepository extends FranchiseeRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(id: string): Promise<Franchisee | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(franchisees)
      .where(and(eq(franchisees.id, id), isNull(franchisees.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findByUserId(userId: string): Promise<Franchisee | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(franchisees)
      .where(
        and(eq(franchisees.userId, userId), isNull(franchisees.deletedAt)),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async list(query: ListFranchiseesQuery): Promise<ListFranchiseesResult> {
    const conditions: SQL[] = [isNull(franchisees.deletedAt)];

    if (query.search) {
      conditions.push(ilike(franchisees.name, `%${query.search}%`));
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(franchisees.isActive, query.isActive));
    }

    if (query.cityId) {
      conditions.push(
        exists(
          this.drizzleService.db
            .select({ one: sql`1` })
            .from(franchiseeCities)
            .where(
              and(
                eq(franchiseeCities.franchiseeId, franchisees.id),
                eq(franchiseeCities.cityId, query.cityId),
              ),
            ),
        ),
      );
    }

    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);

    const cityCountSubquery = sql<number>`(
      select count(*)::int
      from ${franchiseeCities} fc
      where fc.franchisee_id = ${franchisees.id}
    )`;

    const [rows, countRows] = await Promise.all([
      this.drizzleService.db
        .select({
          id: franchisees.id,
          name: franchisees.name,
          phone: franchisees.phone,
          commissionRate: franchisees.commissionRate,
          isActive: franchisees.isActive,
          email: users.email,
          cityCount: cityCountSubquery,
        })
        .from(franchisees)
        .innerJoin(users, eq(franchisees.userId, users.id))
        .where(whereClause)
        .orderBy(franchisees.name)
        .limit(query.limit)
        .offset(skip),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(franchisees)
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    return {
      items: rows.map((row) => this.toListItem(row)),
      total,
    };
  }

  async save(franchisee: Franchisee): Promise<void> {
    const existing = await this.findById(franchisee.id);

    const rowValues = {
      userId: franchisee.userId,
      name: franchisee.name.toString(),
      phone: franchisee.phone.toString(),
      commissionRate: franchisee.commissionRate.toString(),
      isActive: franchisee.isActive,
      asaasWalletId: franchisee.asaasWalletId?.toString() ?? null,
      updatedAt: franchisee.updatedAt,
    };

    if (existing) {
      await this.drizzleService.db
        .update(franchisees)
        .set(rowValues)
        .where(eq(franchisees.id, franchisee.id));

      return;
    }

    await this.drizzleService.db.insert(franchisees).values({
      id: franchisee.id,
      ...rowValues,
      createdAt: franchisee.createdAt,
    });
  }

  async existsEmail(
    email: string,
    excludeUserId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      isNull(users.deletedAt),
      sql`lower(${users.email}) = lower(${email})`,
    ];

    if (excludeUserId) {
      conditions.push(ne(users.id, excludeUserId));
    }

    const rows = await this.drizzleService.db
      .select({ id: users.id })
      .from(users)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async hasActiveFranchiseeOnCity(
    cityId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      eq(franchiseeCities.cityId, cityId),
      eq(franchisees.isActive, true),
      isNull(franchisees.deletedAt),
    ];

    if (excludeFranchiseeId) {
      conditions.push(ne(franchisees.id, excludeFranchiseeId));
    }

    const rows = await this.drizzleService.db
      .select({ id: franchisees.id })
      .from(franchiseeCities)
      .innerJoin(
        franchisees,
        eq(franchiseeCities.franchiseeId, franchisees.id),
      )
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async countCities(franchiseeId: string): Promise<number> {
    const rows = await this.drizzleService.db
      .select({ count: sql<number>`count(*)::int` })
      .from(franchiseeCities)
      .where(eq(franchiseeCities.franchiseeId, franchiseeId));

    return rows[0]?.count ?? 0;
  }

  async linkCity(franchiseeId: string, cityId: string): Promise<void> {
    await this.drizzleService.db.insert(franchiseeCities).values({
      franchiseeId,
      cityId,
    });
  }

  async unlinkCity(franchiseeId: string, cityId: string): Promise<void> {
    await this.drizzleService.db
      .delete(franchiseeCities)
      .where(
        and(
          eq(franchiseeCities.franchiseeId, franchiseeId),
          eq(franchiseeCities.cityId, cityId),
        ),
      );
  }

  async swapCity(
    franchiseeId: string,
    fromCityId: string,
    toCityId: string,
  ): Promise<void> {
    await this.drizzleService.db.transaction(async (tx) => {
      await tx
        .delete(franchiseeCities)
        .where(
          and(
            eq(franchiseeCities.franchiseeId, franchiseeId),
            eq(franchiseeCities.cityId, fromCityId),
          ),
        );

      await tx.insert(franchiseeCities).values({
        franchiseeId,
        cityId: toCityId,
      });
    });
  }

  async listCitiesByFranchiseeId(
    franchiseeId: string,
  ): Promise<FranchiseeCityDto[]> {
    const rows = await this.drizzleService.db
      .select({
        cityId: cities.id,
        name: cities.name,
        stateCode: cities.stateCode,
        slug: cities.slug,
        isActive: cities.isActive,
      })
      .from(franchiseeCities)
      .innerJoin(cities, eq(franchiseeCities.cityId, cities.id))
      .where(
        and(
          eq(franchiseeCities.franchiseeId, franchiseeId),
          isNull(cities.deletedAt),
        ),
      )
      .orderBy(cities.name);

    return rows.map((row) => ({
      cityId: row.cityId,
      name: row.name,
      stateCode: row.stateCode,
      slug: row.slug,
      isActive: row.isActive,
    }));
  }

  async findActiveByCity(cityId: string): Promise<ActiveFranchiseeByCityDto | null> {
    const rows = await this.drizzleService.db
      .select({
        id: franchisees.id,
        name: franchisees.name,
        commissionRate: franchisees.commissionRate,
        asaasWalletId: franchisees.asaasWalletId,
      })
      .from(franchiseeCities)
      .innerJoin(
        franchisees,
        eq(franchiseeCities.franchiseeId, franchisees.id),
      )
      .where(
        and(
          eq(franchiseeCities.cityId, cityId),
          eq(franchisees.isActive, true),
          isNull(franchisees.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      franchiseeId: row.id,
      franchiseeName: row.name,
      commissionRate: Number(row.commissionRate),
      walletId: row.asaasWalletId,
    };
  }

  async listActiveWithoutWallet(): Promise<FranchiseeWalletPendencyDto[]> {
    const cityCountSubquery = sql<number>`(
      select count(*)::int
      from ${franchiseeCities} fc
      where fc.franchisee_id = ${franchisees.id}
    )`;

    const rows = await this.drizzleService.db
      .select({
        id: franchisees.id,
        name: franchisees.name,
        phone: franchisees.phone,
        commissionRate: franchisees.commissionRate,
        email: users.email,
        cityCount: cityCountSubquery,
      })
      .from(franchisees)
      .innerJoin(users, eq(franchisees.userId, users.id))
      .where(
        and(
          eq(franchisees.isActive, true),
          isNull(franchisees.deletedAt),
          isNull(franchisees.asaasWalletId),
        ),
      )
      .orderBy(franchisees.name);

    return rows.map((row) => ({
      franchiseeId: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      commissionRate: Number(row.commissionRate),
      cityCount: row.cityCount,
    }));
  }

  async existsWalletId(
    walletId: string,
    excludeFranchiseeId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      eq(franchisees.asaasWalletId, walletId),
      isNull(franchisees.deletedAt),
    ];

    if (excludeFranchiseeId) {
      conditions.push(ne(franchisees.id, excludeFranchiseeId));
    }

    const rows = await this.drizzleService.db
      .select({ id: franchisees.id })
      .from(franchisees)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  private toEntity(row: typeof franchisees.$inferSelect): Franchisee {
    return new Franchisee({
      id: row.id,
      userId: row.userId,
      name: row.name,
      phone: row.phone,
      commissionRate: Number(row.commissionRate),
      isActive: row.isActive,
      asaasWalletId: row.asaasWalletId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }

  private toListItem(row: {
    id: string;
    name: string;
    phone: string;
    commissionRate: string;
    isActive: boolean;
    email: string;
    cityCount: number;
  }): FranchiseeListItem {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      commissionRate: Number(row.commissionRate),
      cityCount: row.cityCount,
      isActive: row.isActive,
    };
  }
}
