'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

import { mapCityTaxonomyReasonToMessage } from '~/features/taxonomy-city/taxonomy-city-reason-messages';
import {
  TAXONOMY_CYCLE_REASON,
  TAXONOMY_HAS_DEPENDENCIES_REASON,
  TAXONOMY_SLUG_DUPLICATE_REASON,
} from '~/features/taxonomy/taxonomy.types';
import {
  type CityCategoryMutationInput,
  type CityCategoryMutationResult,
  type CityScopedPaginated,
  type ListCityCategoriesParams,
  type ScopedCategoryDto,
  TAXONOMY_CROSS_CITY_REASON,
  TAXONOMY_GLOBAL_READONLY_REASON,
} from '~/features/taxonomy-city/taxonomy-city.types';

const TAXONOMY_BASE = '/v1/franchisee/discovery/taxonomy';
const TAXONOMY_CITY_PATH = '/taxonomia-cidade';
const API_MAX_PAGE_LIMIT = 100;

function revalidateCityTaxonomyPaths(cityId: string) {
  revalidatePath(TAXONOMY_CITY_PATH);
  revalidatePath(`${TAXONOMY_CITY_PATH}/categorias`);
  revalidatePath(`${TAXONOMY_CITY_PATH}/atributos`);
  revalidatePath(`${TAXONOMY_CITY_PATH}/sinonimos`);
  revalidatePath(`${TAXONOMY_CITY_PATH}/curadoria`);
  revalidatePath(`${TAXONOMY_CITY_PATH}?cidade=${cityId}`);
}

function buildListQuery(params: ListCityCategoriesParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set('cityId', params.cityId);
  const page = params.page ?? 1;
  const limit = Math.min(params.limit ?? 20, API_MAX_PAGE_LIMIT);
  searchParams.set('page', String(page));
  searchParams.set('limit', String(limit));
  if (params.search) {
    searchParams.set('search', params.search);
  }
  if (params.isActive !== undefined) {
    searchParams.set('isActive', String(params.isActive));
  }
  if (params.level) {
    searchParams.set('level', params.level);
  }
  return searchParams.toString();
}

function mapScopedCategory(row: ScopedCategoryDto): ScopedCategoryDto {
  return {
    ...row,
    createdAt:
      typeof row.createdAt === 'string'
        ? row.createdAt
        : new Date(row.createdAt).toISOString(),
    updatedAt:
      typeof row.updatedAt === 'string'
        ? row.updatedAt
        : new Date(row.updatedAt).toISOString(),
  };
}

function mapConflictFailure(
  reason: string | undefined,
  fallbackMessage: string,
): ActionResult<never> {
  if (
    reason === TAXONOMY_SLUG_DUPLICATE_REASON ||
    reason === TAXONOMY_CYCLE_REASON ||
    reason === TAXONOMY_HAS_DEPENDENCIES_REASON ||
    reason === TAXONOMY_GLOBAL_READONLY_REASON ||
    reason === TAXONOMY_CROSS_CITY_REASON
  ) {
    return actionFailure(mapCityTaxonomyReasonToMessage(reason), {
      reason,
      statusCode: 409,
    });
  }

  return actionFailure(fallbackMessage, {
    reason,
    statusCode: 409,
  });
}

export async function listCityCategories(
  params: ListCityCategoriesParams,
): Promise<CityScopedPaginated<ScopedCategoryDto>> {
  await assertFranchisee();
  const query = buildListQuery(params);
  const result = await apiClient.get<CityScopedPaginated<ScopedCategoryDto>>(
    `${TAXONOMY_BASE}/categories?${query}`,
  );
  return {
    ...result,
    data: result.data.map(mapScopedCategory),
  };
}

export async function listActiveCityCategoriesForSelect(
  cityId: string,
): Promise<ScopedCategoryDto[]> {
  const categories: ScopedCategoryDto[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await listCityCategories({
      cityId,
      page,
      limit: API_MAX_PAGE_LIMIT,
      isActive: true,
    });
    categories.push(...result.data.filter((item) => item.activeInCity));
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);

  return categories;
}

export async function createCityCategory(
  input: CityCategoryMutationInput,
): Promise<ActionResult<CityCategoryMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityCategoryMutationResult>(
    `${TAXONOMY_BASE}/categories`,
    'POST',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível criar a categoria.',
      );
    }
    return actionFailure('Não foi possível criar a categoria.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(input.cityId);
  return {
    ok: true,
    data: {
      category: mapScopedCategory(result.data.category),
      staleCount: result.data.staleCount,
    },
  };
}

export async function updateCityCategory(
  id: string,
  input: CityCategoryMutationInput,
): Promise<ActionResult<CityCategoryMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityCategoryMutationResult>(
    `${TAXONOMY_BASE}/categories/${id}`,
    'PATCH',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível salvar a categoria.',
      );
    }
    return actionFailure('Não foi possível salvar a categoria.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(input.cityId);
  return {
    ok: true,
    data: {
      category: mapScopedCategory(result.data.category),
      staleCount: result.data.staleCount,
    },
  };
}

export async function toggleCityCategoryStatus(
  cityId: string,
  id: string,
  isActive: boolean,
): Promise<ActionResult<CityCategoryMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityCategoryMutationResult>(
    `${TAXONOMY_BASE}/categories/${id}/status`,
    'PATCH',
    { cityId, isActive },
  );
  if (!result.ok) {
    return actionFailure('Não foi possível atualizar o status.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(cityId);
  return {
    ok: true,
    data: {
      category: mapScopedCategory(result.data.category),
      staleCount: result.data.staleCount,
    },
  };
}

export async function setCityCategoryActivation(
  cityId: string,
  id: string,
  isActive: boolean,
): Promise<ActionResult<CityCategoryMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityCategoryMutationResult>(
    `${TAXONOMY_BASE}/categories/${id}/activation`,
    'PUT',
    { cityId, isActive },
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível alterar a ativação.',
      );
    }
    return actionFailure('Não foi possível alterar a ativação.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(cityId);
  return {
    ok: true,
    data: {
      category: mapScopedCategory(result.data.category),
      staleCount: result.data.staleCount,
    },
  };
}
