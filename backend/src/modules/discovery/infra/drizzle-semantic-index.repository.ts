import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  cosineDistance,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentReviews } from '~/core/database/schema/establishment-reviews.schema';
import {
  establishmentAttributes,
  establishmentEmbeddings,
  establishmentSemanticProfiles,
} from '~/core/database/schema/establishment-semantic.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { attributes, categories } from '~/core/database/schema/taxonomy.schema';
import { SemanticIndexRepository } from '~/modules/discovery/domain/semantic-index-repository.port';
import type {
  CandidateQuery,
  CandidateRow,
  CityCategoryAvailabilityRow,
  IndexState,
  IndexStatus,
  SemanticProfileData,
  UpsertEmbeddingInput,
} from '~/modules/discovery/domain/semantic-profile.types';

const ALL_STATUSES: IndexStatus[] = [
  'PENDING',
  'INDEXED',
  'STALE',
  'FAILED',
];

function buildSearchEligibilityFilters(
  cityId: string,
  applyBillingVitrineGate: boolean,
): SQL[] {
  const filters: SQL[] = [
    eq(establishments.cityId, cityId),
    eq(establishments.isActive, true),
    eq(establishments.isComplete, true),
    isNull(establishments.deletedAt),
    eq(establishmentEmbeddings.status, 'INDEXED'),
  ];

  if (applyBillingVitrineGate) {
    filters.push(
      eq(establishments.billingEligible, true),
      or(
        isNull(establishments.billingEligibleUntil),
        gt(establishments.billingEligibleUntil, sql`now()`),
      )!,
    );
  }

  return filters;
}

@Injectable()
export class DrizzleSemanticIndexRepository extends SemanticIndexRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findIndexState(establishmentId: string): Promise<IndexState | null> {
    const [profile] = await this.drizzleService.db
      .select({
        sourceHash: establishmentSemanticProfiles.sourceHash,
      })
      .from(establishmentSemanticProfiles)
      .where(eq(establishmentSemanticProfiles.establishmentId, establishmentId))
      .limit(1);

    const [embedding] = await this.drizzleService.db
      .select({
        contentHash: establishmentEmbeddings.contentHash,
        status: establishmentEmbeddings.status,
        failureReason: establishmentEmbeddings.failureReason,
      })
      .from(establishmentEmbeddings)
      .where(eq(establishmentEmbeddings.establishmentId, establishmentId))
      .limit(1);

    if (!profile && !embedding) {
      return null;
    }

    return {
      establishmentId,
      sourceHash: profile?.sourceHash ?? null,
      contentHash: embedding?.contentHash ?? null,
      status: embedding?.status ?? 'PENDING',
      failureReason: embedding?.failureReason ?? null,
    };
  }

  async upsertProfile(profile: SemanticProfileData): Promise<void> {
    await this.drizzleService.db
      .insert(establishmentSemanticProfiles)
      .values({
        establishmentId: profile.establishmentId,
        sourceHash: profile.sourceHash,
        services: profile.services,
        specialties: profile.specialties,
        keywords: profile.keywords,
        suggestedCategoryId: profile.suggestedCategoryId,
        confidence: profile.confidence,
        source: profile.source,
        model: profile.model,
        generatedAt: profile.generatedAt,
      })
      .onConflictDoUpdate({
        target: establishmentSemanticProfiles.establishmentId,
        set: {
          sourceHash: profile.sourceHash,
          services: profile.services,
          specialties: profile.specialties,
          keywords: profile.keywords,
          suggestedCategoryId: profile.suggestedCategoryId,
          confidence: profile.confidence,
          model: profile.model,
          generatedAt: profile.generatedAt,
        },
      });
  }

  async upsertEmbedding(input: UpsertEmbeddingInput): Promise<void> {
    const now = new Date();

    await this.drizzleService.db
      .insert(establishmentEmbeddings)
      .values({
        establishmentId: input.establishmentId,
        contentHash: input.contentHash,
        embedding: input.embedding,
        model: input.model,
        dimensions: input.dimensions,
        status: 'INDEXED',
        failureReason: null,
        indexedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: establishmentEmbeddings.establishmentId,
        set: {
          contentHash: input.contentHash,
          embedding: input.embedding,
          model: input.model,
          dimensions: input.dimensions,
          status: 'INDEXED',
          failureReason: null,
          indexedAt: now,
          updatedAt: now,
        },
      });
  }

  async markFailed(establishmentId: string, reason: string): Promise<void> {
    const now = new Date();

    await this.drizzleService.db
      .insert(establishmentEmbeddings)
      .values({
        establishmentId,
        contentHash: '0'.repeat(64),
        embedding: new Array(1536).fill(0),
        model: 'unknown',
        dimensions: 1536,
        status: 'FAILED',
        failureReason: reason.slice(0, 512),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: establishmentEmbeddings.establishmentId,
        set: {
          status: 'FAILED',
          failureReason: reason.slice(0, 512),
          updatedAt: now,
        },
      });
  }

  async markStale(establishmentId: string): Promise<void> {
    const now = new Date();

    await this.drizzleService.db
      .insert(establishmentEmbeddings)
      .values({
        establishmentId,
        contentHash: '0'.repeat(64),
        embedding: new Array(1536).fill(0),
        model: 'unknown',
        dimensions: 1536,
        status: 'STALE',
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: establishmentEmbeddings.establishmentId,
        set: {
          status: 'STALE',
          updatedAt: now,
        },
      });
  }

  async listPendingIds(limit: number): Promise<string[]> {
    return this.listReindexTargetIds(true, limit);
  }

  async listReindexTargetIds(
    onlyPending: boolean,
    limit: number,
  ): Promise<string[]> {
    if (onlyPending) {
      const rows = await this.drizzleService.db
        .select({ establishmentId: establishmentEmbeddings.establishmentId })
        .from(establishmentEmbeddings)
        .where(
          inArray(establishmentEmbeddings.status, [
            'PENDING',
            'STALE',
            'FAILED',
          ]),
        )
        .limit(limit);

      if (rows.length > 0) {
        return rows.map((row) => row.establishmentId);
      }
    }

    const rows = await this.drizzleService.db
      .select({ id: establishments.id })
      .from(establishments)
      .where(isNull(establishments.deletedAt))
      .limit(limit);

    return rows.map((row) => row.id);
  }

  async countByStatus(): Promise<Record<IndexStatus, number>> {
    const rows = await this.drizzleService.db
      .select({
        status: establishmentEmbeddings.status,
        count: sql<number>`count(*)::int`,
      })
      .from(establishmentEmbeddings)
      .groupBy(establishmentEmbeddings.status);

    const counts = Object.fromEntries(
      ALL_STATUSES.map((status) => [status, 0]),
    ) as Record<IndexStatus, number>;

    for (const row of rows) {
      counts[row.status] = row.count;
    }

    return counts;
  }

  async searchCandidates(query: CandidateQuery): Promise<CandidateRow[]> {
    const filters = buildSearchEligibilityFilters(
      query.cityId,
      query.applyBillingVitrineGate,
    );
    if (query.filters.minRating != null) {
      filters.push(
        sql`coalesce(avg_reviews.avg_rating, 0) >= ${query.filters.minRating}`,
      );
    }

    if (query.filters.origin) {
      const { lat, lng, radiusMeters } = query.filters.origin;
      filters.push(
        sql`ST_DWithin(
          ${establishments.location},
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          ${radiusMeters}
        )`,
      );
    }

    if (query.filters.attributeSlugs?.length) {
      const normalizedSlugs = query.filters.attributeSlugs.map((slug) =>
        slug.toLowerCase(),
      );
      filters.push(
        sql`exists (
          select 1
          from ${establishmentAttributes} ea
          inner join ${attributes} a on a.id = ea.attribute_id
          where ea.establishment_id = ${establishments.id}
            and lower(a.slug) in (${sql.join(
              normalizedSlugs.map((slug) => sql`${slug}`),
              sql`, `,
            )})
        )`,
      );
    }

    const distanceExpr = cosineDistance(
      establishmentEmbeddings.embedding,
      query.queryVector,
    );

    const rows = await this.drizzleService.db
      .select({
        establishmentId: establishments.id,
        name: establishments.name,
        slug: establishments.slug,
        neighborhood: establishments.neighborhood,
        similarity: sql<number>`1 - (${distanceExpr})`,
        lat: sql<number | null>`ST_Y(${establishments.location}::geometry)`,
        lng: sql<number | null>`ST_X(${establishments.location}::geometry)`,
        averageRating: sql<number | null>`(
          select avg(${establishmentReviews.rating})::float
          from ${establishmentReviews}
          where ${establishmentReviews.establishmentId} = ${establishments.id}
            and ${establishmentReviews.deletedAt} is null
        )`,
        businessHours: establishments.businessHours,
        isComplete: establishments.isComplete,
        billingEligible: establishments.billingEligible,
        billingEligibleUntil: establishments.billingEligibleUntil,
      })
      .from(establishmentEmbeddings)
      .innerJoin(
        establishments,
        eq(establishmentEmbeddings.establishmentId, establishments.id),
      )
      .where(and(...filters))
      .orderBy(asc(distanceExpr))
      .limit(query.candidateLimit);

    return rows.map((row) => ({
      establishmentId: row.establishmentId,
      name: row.name,
      slug: row.slug,
      neighborhood: row.neighborhood,
      similarity: row.similarity,
      lat: row.lat,
      lng: row.lng,
      averageRating: row.averageRating,
      businessHours: row.businessHours as Record<string, unknown> | null,
      isComplete: row.isComplete,
      billingEligible: row.billingEligible,
      billingEligibleUntil: row.billingEligibleUntil,
    }));
  }

  async listCategoryAvailability(input: {
    cityId: string;
    applyBillingVitrineGate: boolean;
  }): Promise<CityCategoryAvailabilityRow[]> {
    const filters = buildSearchEligibilityFilters(
      input.cityId,
      input.applyBillingVitrineGate,
    );
    filters.push(isNotNull(establishments.categoryId));

    const rows = await this.drizzleService.db
      .select({
        categoryId: establishments.categoryId,
        name: categories.name,
        slug: categories.slug,
        establishmentCount: sql<number>`count(*)::int`,
      })
      .from(establishmentEmbeddings)
      .innerJoin(
        establishments,
        eq(establishmentEmbeddings.establishmentId, establishments.id),
      )
      .innerJoin(categories, eq(establishments.categoryId, categories.id))
      .where(and(...filters))
      .groupBy(establishments.categoryId, categories.name, categories.slug)
      .having(sql`count(*) > 0`)
      .orderBy(desc(sql`count(*)`));

    return rows.map((row) => ({
      categoryId: row.categoryId!,
      name: row.name,
      slug: row.slug,
      establishmentCount: row.establishmentCount,
    }));
  }
}
