import { Injectable } from '@nestjs/common';
import { and, eq, ilike, isNull, ne, sql, type SQL } from 'drizzle-orm';

import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { cities } from '~/core/database/schema/cities.schema';
import {
  CityRepository,
  type ListCitiesQuery,
  type ListCitiesResult,
} from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

@Injectable()
export class DrizzleCityRepository extends CityRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async save(city: City): Promise<City> {
    const existing = await this.findById(city.id);

    const rowValues = {
      name: city.name.toString(),
      stateCode: city.stateCode.toString(),
      slug: city.slug.toString(),
      hostname: city.hostname?.toString() ?? null,
      country: city.country,
      isActive: city.isActive,
      updatedAt: city.updatedAt,
    };

    if (existing) {
      const rows = await this.drizzleService.db
        .update(cities)
        .set(rowValues)
        .where(eq(cities.id, city.id))
        .returning();

      const row = rows[0];
      if (!row) {
        throw new Error('City update returned no row');
      }

      return this.toEntity(row);
    }

    const rows = await this.drizzleService.db
      .insert(cities)
      .values({
        id: city.id,
        ...rowValues,
        createdAt: city.createdAt,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('City insert returned no row');
    }

    return this.toEntity(row);
  }

  async findById(id: string): Promise<City | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cities)
      .where(and(eq(cities.id, id), isNull(cities.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async existsByNameAndState(
    name: string,
    stateCode: string,
    excludeCityId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      isNull(cities.deletedAt),
      sql`lower(${cities.name}) = lower(${name})`,
      sql`upper(${cities.stateCode}) = upper(${stateCode})`,
    ];

    if (excludeCityId) {
      conditions.push(ne(cities.id, excludeCityId));
    }

    const rows = await this.drizzleService.db
      .select({ id: cities.id })
      .from(cities)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async existsBySlug(slug: string, excludeCityId?: string): Promise<boolean> {
    const conditions: SQL[] = [
      isNull(cities.deletedAt),
      sql`lower(${cities.slug}) = lower(${slug})`,
    ];

    if (excludeCityId) {
      conditions.push(ne(cities.id, excludeCityId));
    }

    const rows = await this.drizzleService.db
      .select({ id: cities.id })
      .from(cities)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async existsByHostname(
    hostname: string,
    excludeCityId?: string,
  ): Promise<boolean> {
    const conditions: SQL[] = [
      isNull(cities.deletedAt),
      sql`lower(${cities.hostname}) = lower(${hostname})`,
    ];

    if (excludeCityId) {
      conditions.push(ne(cities.id, excludeCityId));
    }

    const rows = await this.drizzleService.db
      .select({ id: cities.id })
      .from(cities)
      .where(and(...conditions))
      .limit(1);

    return rows.length > 0;
  }

  async list(query: ListCitiesQuery): Promise<ListCitiesResult> {
    const conditions: SQL[] = [isNull(cities.deletedAt)];

    if (query.search) {
      conditions.push(ilike(cities.name, `%${query.search}%`));
    }

    if (query.stateCode) {
      conditions.push(
        sql`upper(${cities.stateCode}) = upper(${query.stateCode})`,
      );
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(cities.isActive, query.isActive));
    }

    const whereClause = and(...conditions);
    const skip = calculateSkip(query.page, query.limit);

    const [rows, countRows] = await Promise.all([
      this.drizzleService.db
        .select()
        .from(cities)
        .where(whereClause)
        .orderBy(cities.name)
        .limit(query.limit)
        .offset(skip),
      this.drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(cities)
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    return {
      items: rows.map((row) => this.toEntity(row)),
      total,
    };
  }

  async findByHostname(hostname: string): Promise<City | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cities)
      .where(
        and(
          isNull(cities.deletedAt),
          eq(cities.isActive, true),
          sql`lower(${cities.hostname}) = lower(${hostname})`,
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findActiveBySlug(slug: string): Promise<City | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cities)
      .where(
        and(
          isNull(cities.deletedAt),
          eq(cities.isActive, true),
          sql`lower(${cities.slug}) = lower(${slug})`,
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async findBySlug(slug: string): Promise<City | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cities)
      .where(
        and(
          isNull(cities.deletedAt),
          sql`lower(${cities.slug}) = lower(${slug})`,
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity(row);
  }

  async listActivePublic(): Promise<City[]> {
    const rows = await this.drizzleService.db
      .select()
      .from(cities)
      .where(and(isNull(cities.deletedAt), eq(cities.isActive, true)))
      .orderBy(cities.name);

    return rows.map((row) => this.toEntity(row));
  }

  private toEntity(row: typeof cities.$inferSelect): City {
    return new City({
      id: row.id,
      name: row.name,
      stateCode: row.stateCode,
      slug: row.slug,
      hostname: row.hostname,
      country: row.country,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }
}
