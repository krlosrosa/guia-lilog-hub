import { Injectable } from '@nestjs/common';
import { and, eq, ilike, inArray, isNull, sql, type SQL } from 'drizzle-orm';

import {
  buildPaginatedResult,
  calculateSkip,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import { cities } from '~/core/database/schema/cities.schema';
import { cityPrices } from '~/core/database/schema/city-prices.schema';
import {
  CityPriceRepository,
  type CityPriceDetailDto,
  type CityPricingListItemDto,
  type ListCityPricingQuery,
} from '~/modules/billing/domain/city-price-repository.port';
import { CityPrice } from '~/modules/billing/domain/city-price.entity';
import {
  cityPriceToEntity,
  cityPriceToRow,
} from '~/modules/billing/infra/gateways/repositories/city-price.mapper';

@Injectable()
export class DrizzleCityPriceRepository extends CityPriceRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findByCityId(cityId: string): Promise<CityPrice | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(cityPrices)
      .where(and(eq(cityPrices.cityId, cityId), isNull(cityPrices.deletedAt)))
      .limit(1);

    const row = rows[0];
    return row ? cityPriceToEntity(row) : null;
  }

  async findByCityIds(cityIds: string[]): Promise<Map<string, CityPrice>> {
    if (cityIds.length === 0) {
      return new Map();
    }

    const uniqueCityIds = [...new Set(cityIds)];
    const rows = await this.drizzleService.db
      .select()
      .from(cityPrices)
      .where(
        and(
          inArray(cityPrices.cityId, uniqueCityIds),
          isNull(cityPrices.deletedAt),
        ),
      );

    const result = new Map<string, CityPrice>();

    for (const row of rows) {
      result.set(row.cityId, cityPriceToEntity(row));
    }

    return result;
  }

  async save(cityPrice: CityPrice): Promise<void> {
    const existing = await this.findByCityId(cityPrice.cityId);
    const rowValues = cityPriceToRow(cityPrice);

    if (existing) {
      await this.drizzleService.db
        .update(cityPrices)
        .set({
          monthlyPrice: rowValues.monthlyPrice,
          updatedAt: rowValues.updatedAt,
        })
        .where(eq(cityPrices.id, existing.id));
      return;
    }

    await this.drizzleService.db.insert(cityPrices).values(rowValues);
  }

  async cityExists(cityId: string): Promise<boolean> {
    const rows = await this.drizzleService.db
      .select({ id: cities.id })
      .from(cities)
      .where(and(eq(cities.id, cityId), isNull(cities.deletedAt)))
      .limit(1);

    return rows.length > 0;
  }

  async getCityPriceDetail(cityId: string): Promise<CityPriceDetailDto | null> {
    const rows = await this.drizzleService.db
      .select({
        cityId: cities.id,
        cityName: cities.name,
        stateCode: cities.stateCode,
        slug: cities.slug,
        monthlyPrice: cityPrices.monthlyPrice,
        updatedAt: cityPrices.updatedAt,
      })
      .from(cities)
      .leftJoin(
        cityPrices,
        and(
          eq(cityPrices.cityId, cities.id),
          isNull(cityPrices.deletedAt),
        ),
      )
      .where(and(eq(cities.id, cityId), isNull(cities.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toDetailDto(row);
  }

  async listCityPricing(
    query: ListCityPricingQuery,
  ): Promise<PaginatedResult<CityPricingListItemDto>> {
    const conditions: SQL[] = [isNull(cities.deletedAt)];

    if (query.search) {
      conditions.push(ilike(cities.name, `%${query.search}%`));
    }

    if (query.stateCode) {
      conditions.push(
        sql`upper(${cities.stateCode}) = upper(${query.stateCode})`,
      );
    }

    const whereClause = and(...conditions);

    const countRows = await this.drizzleService.db
      .select({ total: sql<number>`count(*)::int` })
      .from(cities)
      .where(whereClause);

    const total = countRows[0]?.total ?? 0;
    const skip = calculateSkip(query.page, query.limit);

    const rows = await this.drizzleService.db
      .select({
        cityId: cities.id,
        cityName: cities.name,
        stateCode: cities.stateCode,
        slug: cities.slug,
        cityIsActive: cities.isActive,
        monthlyPrice: cityPrices.monthlyPrice,
        updatedAt: cityPrices.updatedAt,
      })
      .from(cities)
      .leftJoin(
        cityPrices,
        and(
          eq(cityPrices.cityId, cities.id),
          isNull(cityPrices.deletedAt),
        ),
      )
      .where(whereClause)
      .orderBy(cities.name)
      .limit(query.limit)
      .offset(skip);

    const data = rows.map((row) => this.toListItemDto(row));

    return buildPaginatedResult(data, total, query.page, query.limit);
  }

  private toDetailDto(row: {
    cityId: string;
    cityName: string;
    stateCode: string;
    slug: string;
    monthlyPrice: string | null;
    updatedAt: Date | null;
  }): CityPriceDetailDto {
    const priced = row.monthlyPrice !== null;

    return {
      cityId: row.cityId,
      cityName: row.cityName,
      stateCode: row.stateCode,
      slug: row.slug,
      monthlyPrice: priced ? Number(row.monthlyPrice) : null,
      pricingStatus: priced ? 'PRICED' : 'AWAITING_PRICING',
      updatedAt: row.updatedAt?.toISOString() ?? null,
    };
  }

  private toListItemDto(row: {
    cityId: string;
    cityName: string;
    stateCode: string;
    slug: string;
    cityIsActive: boolean;
    monthlyPrice: string | null;
    updatedAt: Date | null;
  }): CityPricingListItemDto {
    const priced = row.monthlyPrice !== null;

    return {
      cityId: row.cityId,
      cityName: row.cityName,
      stateCode: row.stateCode,
      slug: row.slug,
      cityIsActive: row.cityIsActive,
      monthlyPrice: priced ? Number(row.monthlyPrice) : null,
      pricingStatus: priced ? 'PRICED' : 'AWAITING_PRICING',
      updatedAt: row.updatedAt?.toISOString() ?? null,
    };
  }
}
