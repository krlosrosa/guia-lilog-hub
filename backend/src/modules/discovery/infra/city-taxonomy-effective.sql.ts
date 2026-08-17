import {
  and,
  eq,
  isNull,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import {
  attributes,
  categories,
  cityTaxonomyActivations,
  taxonomySynonyms,
} from '~/core/database/schema/taxonomy.schema';
import type {
  TaxonomyScope,
  TaxonomyTargetKind,
} from '~/modules/discovery/domain/city-taxonomy-repository.port';

type ScopedTaxonomyTable = typeof categories | typeof attributes;

function globalDeactivationSubquery(
  table: ScopedTaxonomyTable,
  targetKind: TaxonomyTargetKind,
  cityId: string,
) {
  return notExists(
    sql`(SELECT 1 FROM ${cityTaxonomyActivations} AS a
      WHERE a.city_id = ${cityId}
        AND a.target_kind = ${targetKind}
        AND a.target_id = ${table.id}
        AND a.is_active = false)`,
  );
}

export function buildEffectiveTaxonomyPredicate(
  table: ScopedTaxonomyTable,
  targetKind: TaxonomyTargetKind,
  cityId: string,
): SQL {
  return and(
    isNull(table.deletedAt),
    eq(table.isActive, true),
    or(
      eq(table.cityId, cityId),
      and(isNull(table.cityId), globalDeactivationSubquery(table, targetKind, cityId)),
    ),
  )!;
}

export function buildTaxonomyScopeExpression(table: ScopedTaxonomyTable) {
  return sql<TaxonomyScope>`CASE WHEN ${table.cityId} IS NULL THEN 'GLOBAL' ELSE 'LOCAL' END`;
}

export function buildActiveInCityExpression(
  table: ScopedTaxonomyTable,
  targetKind: TaxonomyTargetKind,
  cityId: string,
) {
  return sql<boolean>`CASE
    WHEN ${table.cityId} IS NOT NULL THEN ${table.isActive}
    ELSE COALESCE((
      SELECT a.is_active
      FROM ${cityTaxonomyActivations} AS a
      WHERE a.city_id = ${cityId}
        AND a.target_kind = ${targetKind}
        AND a.target_id = ${table.id}
    ), true)
  END`;
}

export function buildScopedCategoryVisibilityPredicate(cityId: string): SQL {
  return and(
    isNull(categories.deletedAt),
    or(eq(categories.cityId, cityId), isNull(categories.cityId)),
  )!;
}

export function buildScopedAttributeVisibilityPredicate(cityId: string): SQL {
  return and(
    isNull(attributes.deletedAt),
    or(eq(attributes.cityId, cityId), isNull(attributes.cityId)),
  )!;
}

function effectiveTargetExists(
  table: ScopedTaxonomyTable,
  targetKind: TaxonomyTargetKind,
  cityId: string,
): SQL {
  return sql`EXISTS (
    SELECT 1 FROM ${table} AS item
    WHERE item.id = ${taxonomySynonyms.targetId}
      AND item.deleted_at IS NULL
      AND item.is_active = true
      AND (
        item.city_id = ${cityId}
        OR (
          item.city_id IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM ${cityTaxonomyActivations} AS a
            WHERE a.city_id = ${cityId}
              AND a.target_kind = ${targetKind}
              AND a.target_id = item.id
              AND a.is_active = false
          )
        )
      )
  )`;
}

export function buildEffectiveSynonymPredicate(cityId: string): SQL {
  return and(
    isNull(taxonomySynonyms.deletedAt),
    or(
      eq(taxonomySynonyms.cityId, cityId),
      and(
        isNull(taxonomySynonyms.cityId),
        or(
          and(
            eq(taxonomySynonyms.kind, 'CATEGORY'),
            effectiveTargetExists(categories, 'CATEGORY', cityId),
          ),
          and(
            eq(taxonomySynonyms.kind, 'ATTRIBUTE'),
            effectiveTargetExists(attributes, 'ATTRIBUTE', cityId),
          ),
        ),
      ),
    ),
  )!;
}

export function buildEffectiveChildCategoryPredicate(
  parentId: string,
  cityId: string,
): SQL {
  return and(
    eq(categories.parentId, parentId),
    buildEffectiveTaxonomyPredicate(categories, 'CATEGORY', cityId),
  )!;
}
