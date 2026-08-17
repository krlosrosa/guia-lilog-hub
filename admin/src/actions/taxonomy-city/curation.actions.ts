'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

import { mapCityTaxonomyReasonToMessage } from '~/features/taxonomy-city/taxonomy-city-reason-messages';
import {
  CURATION_NOT_FOUND_REASON,
  type CurationDetailDto,
  type CurationListItemDto,
  type CurationPriority,
  type CurationStats,
  type Paginated,
  type SaveCurationCorrectionInput,
  type SaveCurationCorrectionResult,
} from '~/features/taxonomy/taxonomy.types';

const CURATION_BASE = '/v1/franchisee/discovery/curation';
const TAXONOMY_CITY_PATH = '/taxonomia-cidade';

type BackendCurationListRow = {
  establishmentId: string;
  name: string;
  slug: string;
  cityId: string;
  cityName: string;
  categoryId: string | null;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  profileSource: 'AI' | 'OWNER' | null;
  indexStatus: 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED' | null;
};

type BackendCurationDetail = {
  establishmentId: string;
  name: string;
  slug: string;
  cityId: string;
  cityName: string;
  categoryId: string | null;
  categoryName: string | null;
  profile: {
    services: string[];
    specialties: string[];
    keywords: string[];
    suggestedCategoryId: string | null;
    suggestedCategoryName: string | null;
    confidence: 'LOW' | 'MEDIUM' | 'HIGH';
    source: 'AI' | 'OWNER';
    model: string | null;
    generatedAt: string;
  } | null;
  attributes: Array<{
    attributeId: string;
    attributeName: string;
    attributeSlug: string;
    source: 'AI' | 'OWNER';
  }>;
  indexStatus: 'PENDING' | 'INDEXED' | 'STALE' | 'FAILED' | null;
};

type BackendCategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  scope: 'GLOBAL' | 'LOCAL';
};

type BackendAttributeOption = {
  id: string;
  name: string;
  scope: 'GLOBAL' | 'LOCAL';
};

function revalidateCityCurationPaths(cityId: string, establishmentId?: string) {
  revalidatePath(TAXONOMY_CITY_PATH);
  revalidatePath(`${TAXONOMY_CITY_PATH}/curadoria`);
  revalidatePath(`${TAXONOMY_CITY_PATH}/curadoria?cidade=${cityId}`);
  if (establishmentId) {
    revalidatePath(`${TAXONOMY_CITY_PATH}/curadoria/${establishmentId}`);
  }
}

function buildListQuery(params: {
  cityId: string;
  page?: number;
  limit?: number;
  search?: string;
  priority?: CurationPriority;
}): string {
  const searchParams = new URLSearchParams();
  searchParams.set('cityId', params.cityId);
  searchParams.set('page', String(params.page ?? 1));
  searchParams.set('limit', String(params.limit ?? 20));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.priority) {
    searchParams.set('priority', params.priority);
  }
  return searchParams.toString();
}

function mapListItem(row: BackendCurationListRow): CurationListItemDto {
  return {
    establishmentId: row.establishmentId,
    name: row.name,
    slug: row.slug,
    cityName: row.cityName,
    cityStateCode: '',
    suggestedCategoryName: null,
    profileSource: row.profileSource ?? 'AI',
    confidence: row.confidence ?? 'LOW',
    indexStatus: row.indexStatus ?? 'PENDING',
  };
}

function formatCategoryLabel(
  category: BackendCategoryOption,
  parentName?: string | null,
): string {
  const scopeLabel = category.scope === 'GLOBAL' ? 'Global' : 'Local';
  const hierarchy = parentName ? `${parentName} → ${category.name}` : category.name;
  return `${hierarchy} (${scopeLabel})`;
}

function mapCurationDetail(
  raw: BackendCurationDetail,
  categoryOptions: BackendCategoryOption[],
  attributeOptions: BackendAttributeOption[],
  cityStateCode: string,
): CurationDetailDto {
  const parentNameById = new Map(
    categoryOptions.map((category) => [category.id, category.name]),
  );
  const aiAttributes = raw.attributes.filter((item) => item.source === 'AI');
  const ownerAttributes = raw.attributes.filter((item) => item.source === 'OWNER');

  return {
    establishment: {
      id: raw.establishmentId,
      name: raw.name,
      slug: raw.slug,
      cityName: raw.cityName,
      cityStateCode,
    },
    aiProfile: {
      suggestedCategoryId: raw.profile?.suggestedCategoryId ?? null,
      suggestedCategoryName: raw.profile?.suggestedCategoryName ?? null,
      suggestedCategoryPath: raw.profile?.suggestedCategoryName ?? null,
      services: raw.profile?.services ?? [],
      specialties: raw.profile?.specialties ?? [],
      keywords: raw.profile?.keywords ?? [],
      attributeIds: aiAttributes.map((item) => item.attributeId),
      attributeNames: aiAttributes.map((item) => item.attributeName),
      confidence: raw.profile?.confidence ?? 'LOW',
      source: 'AI',
      model: raw.profile?.model ?? null,
      generatedAt: raw.profile?.generatedAt ?? null,
    },
    humanProfile: {
      categoryId: raw.categoryId,
      services: raw.profile?.source === 'OWNER' ? raw.profile.services : [],
      specialties:
        raw.profile?.source === 'OWNER' ? raw.profile.specialties : [],
      attributeIds: ownerAttributes.map((item) => item.attributeId),
      source: raw.profile?.source === 'OWNER' ? 'OWNER' : 'AI',
    },
    indexStatus: raw.indexStatus ?? 'PENDING',
    availableCategories: categoryOptions.map((category) => ({
      id: category.id,
      name: formatCategoryLabel(
        category,
        category.parentId ? parentNameById.get(category.parentId) : null,
      ),
      parentName: category.parentId
        ? (parentNameById.get(category.parentId) ?? null)
        : null,
    })),
    availableAttributes: attributeOptions.map((attribute) => ({
      id: attribute.id,
      name: `${attribute.name} (${attribute.scope === 'GLOBAL' ? 'Global' : 'Local'})`,
    })),
  };
}

export async function listCityCurationEstablishments(params: {
  cityId: string;
  page?: number;
  limit?: number;
  search?: string;
  priority?: CurationPriority;
}): Promise<Paginated<CurationListItemDto>> {
  await assertFranchisee();
  const query = buildListQuery(params);
  const result = await apiClient.get<Paginated<BackendCurationListRow>>(
    `${CURATION_BASE}/establishments?${query}`,
  );
  return {
    data: result.data.map(mapListItem),
    meta: result.meta,
  };
}

export async function getCityCurationStats(cityId: string): Promise<CurationStats> {
  await assertFranchisee();
  const [lowConfidence, unclassified, stale, curated] = await Promise.all([
    listCityCurationEstablishments({
      cityId,
      priority: 'low-confidence',
      limit: 1,
    }),
    listCityCurationEstablishments({
      cityId,
      priority: 'unclassified',
      limit: 1,
    }),
    listCityCurationEstablishments({ cityId, priority: 'stale', limit: 1 }),
    listCityCurationEstablishments({ cityId, priority: 'curated', limit: 1 }),
  ]);

  return {
    lowConfidence: lowConfidence.meta.total,
    unclassified: unclassified.meta.total,
    stale: stale.meta.total,
    curated: curated.meta.total,
  };
}

export async function getCityCurationDetail(
  cityId: string,
  establishmentId: string,
  cityStateCode: string,
): Promise<CurationDetailDto | null> {
  await assertFranchisee();
  try {
    const response = await apiClient.get<{
      detail: BackendCurationDetail;
      categoryOptions: BackendCategoryOption[];
      attributeOptions: BackendAttributeOption[];
    }>(
      `${CURATION_BASE}/establishments/${establishmentId}?cityId=${encodeURIComponent(cityId)}`,
    );
    return mapCurationDetail(
      response.detail,
      response.categoryOptions,
      response.attributeOptions,
      cityStateCode,
    );
  } catch {
    return null;
  }
}

export async function getCityCurationDetailOrNotFound(
  cityId: string,
  establishmentId: string,
  cityStateCode: string,
): Promise<CurationDetailDto> {
  const detail = await getCityCurationDetail(cityId, establishmentId, cityStateCode);
  if (!detail) {
    notFound();
  }
  return detail;
}

export async function saveCityCurationCorrection(
  cityId: string,
  establishmentId: string,
  input: SaveCurationCorrectionInput,
): Promise<ActionResult<SaveCurationCorrectionResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<SaveCurationCorrectionResult>(
    `${CURATION_BASE}/establishments/${establishmentId}`,
    'PUT',
    { cityId, ...input },
  );
  if (!result.ok) {
    if (
      result.status === 404 &&
      result.payload.reason === CURATION_NOT_FOUND_REASON
    ) {
      return actionFailure(mapCityTaxonomyReasonToMessage(CURATION_NOT_FOUND_REASON), {
        reason: CURATION_NOT_FOUND_REASON,
        statusCode: 404,
      });
    }
    return actionFailure('Não foi possível salvar a correção.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityCurationPaths(cityId, establishmentId);
  return { ok: true, data: result.data };
}
