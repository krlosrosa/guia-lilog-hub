import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
  DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
  DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type TaxonomyScope = 'GLOBAL' | 'LOCAL';

export type ScopedTaxonomyRow = {
  scope: TaxonomyScope;
  cityId: string | null;
};

export type ScopeAssertionSuccess = { success: true };

export type EditableScopeAssertionFailure = {
  success: false;
  reason:
    | typeof DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON
    | typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON;
};

export type ParentScopeAssertionFailure = {
  success: false;
  reason: typeof DISCOVERY_TAXONOMY_CROSS_CITY_REASON;
};

export type LinkScopeAssertionFailure = {
  success: false;
  reason: typeof DISCOVERY_TAXONOMY_LINK_SCOPE_REASON;
};

/** @deprecated Prefer method-specific assertion result types. */
export type ScopeAssertionFailure =
  | EditableScopeAssertionFailure
  | ParentScopeAssertionFailure
  | LinkScopeAssertionFailure;

export type EditableScopeAssertionResult =
  | ScopeAssertionSuccess
  | EditableScopeAssertionFailure;

export type ParentScopeAssertionResult =
  | ScopeAssertionSuccess
  | ParentScopeAssertionFailure;

export type LinkScopeAssertionResult =
  | ScopeAssertionSuccess
  | LinkScopeAssertionFailure;

function isGlobalRow(row: ScopedTaxonomyRow): boolean {
  return row.scope === 'GLOBAL' || row.cityId === null;
}

export class CityTaxonomyScopeService {
  assertEditable(
    row: ScopedTaxonomyRow,
    cityId: string,
  ): EditableScopeAssertionResult {
    if (isGlobalRow(row)) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_GLOBAL_READONLY_REASON,
      };
    }

    if (row.cityId !== cityId) {
      return {
        success: false,
        reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
      };
    }

    return { success: true };
  }

  assertParentScope(
    parent: ScopedTaxonomyRow | null,
    cityId: string,
  ): ParentScopeAssertionResult {
    if (!parent) {
      return { success: true };
    }

    if (isGlobalRow(parent)) {
      return { success: true };
    }

    if (parent.cityId !== cityId) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_CROSS_CITY_REASON,
      };
    }

    return { success: true };
  }

  assertLinkScope(
    category: ScopedTaxonomyRow,
    attribute: ScopedTaxonomyRow,
    _cityId: string,
  ): LinkScopeAssertionResult {
    if (isGlobalRow(category) && isGlobalRow(attribute)) {
      return {
        success: false,
        reason: DISCOVERY_TAXONOMY_LINK_SCOPE_REASON,
      };
    }

    return { success: true };
  }
}
