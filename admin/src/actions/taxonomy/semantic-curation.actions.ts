'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';

import { mapTaxonomyReasonToMessage } from '~/features/taxonomy/taxonomy-reason-messages';
import {
  CURATION_NOT_FOUND_REASON,
  type CurationDetailDto,
  type CurationListItemDto,
  type CurationStats,
  type ListCurationParams,
  type Paginated,
  type SaveCurationCorrectionInput,
  type SaveCurationCorrectionResult,
} from '~/features/taxonomy/taxonomy.types';

const CURATION_BASE = '/v1/admin/discovery/curation';
const TAXONOMY_BASE = '/v1/admin/discovery/taxonomy';
const CURATION_PATH = '/taxonomia/curadoria';
const TAXONOMY_PATH = '/taxonomia';

function buildListQuery(params: ListCurationParams): string {
  const searchParams = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.cityId) {
    searchParams.set('cityId', params.cityId);
  }
  if (params.priority) {
    searchParams.set('priority', params.priority);
  }
  return searchParams.toString();
}

function revalidateCurationPaths(establishmentId?: string) {
  revalidatePath(TAXONOMY_PATH);
  revalidatePath(CURATION_PATH);
  if (establishmentId) {
    revalidatePath(`${CURATION_PATH}/${establishmentId}`);
  }
}

export async function listCurationEstablishments(
  params: ListCurationParams = {},
): Promise<Paginated<CurationListItemDto>> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<Paginated<CurationListItemDto>>(
    `${CURATION_BASE}/establishments?${query}`,
  );
}

export async function getCurationStats(): Promise<CurationStats> {
  await assertSuperAdmin();
  const [lowConfidence, unclassified, stale, curated] = await Promise.all([
    listCurationEstablishments({ priority: 'low-confidence', limit: 1 }),
    listCurationEstablishments({ priority: 'unclassified', limit: 1 }),
    listCurationEstablishments({ priority: 'stale', limit: 1 }),
    listCurationEstablishments({ priority: 'curated', limit: 1 }),
  ]);

  return {
    lowConfidence: lowConfidence.meta.total,
    unclassified: unclassified.meta.total,
    stale: stale.meta.total,
    curated: curated.meta.total,
  };
}

export async function getCurationDetail(
  establishmentId: string,
): Promise<CurationDetailDto | null> {
  await assertSuperAdmin();
  try {
    const response = await apiClient.get<{ detail: CurationDetailDto }>(
      `${CURATION_BASE}/establishments/${establishmentId}`,
    );
    return response.detail;
  } catch {
    return null;
  }
}

export async function getCurationDetailOrNotFound(
  establishmentId: string,
): Promise<CurationDetailDto> {
  const detail = await getCurationDetail(establishmentId);
  if (!detail) {
    notFound();
  }
  return detail;
}

export async function saveCurationCorrection(
  establishmentId: string,
  input: SaveCurationCorrectionInput,
): Promise<ActionResult<SaveCurationCorrectionResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<SaveCurationCorrectionResult>(
    `${CURATION_BASE}/establishments/${establishmentId}`,
    'PUT',
    input,
  );
  if (!result.ok) {
    if (result.status === 404 && result.payload.reason === CURATION_NOT_FOUND_REASON) {
      return actionFailure(mapTaxonomyReasonToMessage(CURATION_NOT_FOUND_REASON), {
        reason: CURATION_NOT_FOUND_REASON,
        statusCode: 404,
      });
    }
    return actionFailure('Não foi possível salvar a correção.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCurationPaths(establishmentId);
  return { ok: true, data: result.data };
}

export async function getTaxonomyOverviewMetrics() {
  await assertSuperAdmin();

  const fetchTotal = async (path: string): Promise<number> => {
    const result = await apiClient.get<Paginated<unknown>>(`${path}&limit=1`);
    return result.meta.total;
  };

  const [
    activeCategories,
    rootCategories,
    childCategories,
    activeAttributes,
    synonyms,
    lowConfidence,
    stale,
  ] = await Promise.all([
    fetchTotal(`${TAXONOMY_BASE}/categories?page=1&isActive=true`),
    fetchTotal(`${TAXONOMY_BASE}/categories?page=1&isActive=true&level=root`),
    fetchTotal(`${TAXONOMY_BASE}/categories?page=1&isActive=true&level=child`),
    fetchTotal(`${TAXONOMY_BASE}/attributes?page=1&isActive=true`),
    fetchTotal(`${TAXONOMY_BASE}/synonyms?page=1`),
    fetchTotal(
      `${CURATION_BASE}/establishments?page=1&priority=low-confidence`,
    ),
    fetchTotal(`${CURATION_BASE}/establishments?page=1&priority=stale`),
  ]);

  const pendingCount = lowConfidence + stale;

  return {
    categories: {
      total: activeCategories,
      rootCount: rootCategories,
      subcategoryCount: childCategories,
    },
    attributes: {
      total: activeAttributes,
    },
    synonyms: {
      total: synonyms,
    },
    curation: {
      pendingCount,
      subtitle: 'baixa confiança ou STALE',
    },
  };
}
