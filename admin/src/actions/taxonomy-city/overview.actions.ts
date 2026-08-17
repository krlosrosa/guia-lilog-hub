'use server';

import { apiClient } from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

import type { CityTaxonomyOverviewMetrics } from '~/features/taxonomy-city/taxonomy-city.types';

const TAXONOMY_BASE = '/v1/franchisee/discovery/taxonomy';

export async function getCityTaxonomyOverview(
  cityId: string,
): Promise<CityTaxonomyOverviewMetrics> {
  await assertFranchisee();
  const response = await apiClient.get<{ overview: CityTaxonomyOverviewMetrics }>(
    `${TAXONOMY_BASE}/overview?cityId=${encodeURIComponent(cityId)}`,
  );
  return response.overview;
}

export async function getCityCurationPendingCount(cityId: string): Promise<number> {
  await assertFranchisee();
  const [lowConfidence, stale] = await Promise.all([
    apiClient.get<{ meta: { total: number } }>(
      `/v1/franchisee/discovery/curation/establishments?cityId=${encodeURIComponent(cityId)}&page=1&limit=1&priority=low-confidence`,
    ),
    apiClient.get<{ meta: { total: number } }>(
      `/v1/franchisee/discovery/curation/establishments?cityId=${encodeURIComponent(cityId)}&page=1&limit=1&priority=stale`,
    ),
  ]);
  return lowConfidence.meta.total + stale.meta.total;
}
