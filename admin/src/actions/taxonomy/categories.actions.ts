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
  TAXONOMY_CYCLE_REASON,
  TAXONOMY_HAS_DEPENDENCIES_REASON,
  TAXONOMY_SLUG_DUPLICATE_REASON,
  type CategoryDto,
  type CategoryMutationInput,
  type CategoryMutationResult,
  type ListCategoriesParams,
  type Paginated,
} from '~/features/taxonomy/taxonomy.types';

const TAXONOMY_BASE = '/v1/admin/discovery/taxonomy';
const CATEGORIES_PATH = '/taxonomia/categorias';
const TAXONOMY_PATH = '/taxonomia';
const API_MAX_PAGE_LIMIT = 100;

function buildListQuery(params: ListCategoriesParams): string {
  const searchParams = new URLSearchParams();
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

function revalidateCategoryPaths() {
  revalidatePath(TAXONOMY_PATH);
  revalidatePath(CATEGORIES_PATH);
  revalidatePath('/taxonomia/atributos');
  revalidatePath('/taxonomia/sinonimos');
}

function mapConflictFailure(
  reason: string | undefined,
  fallbackMessage: string,
): ActionResult<never> {
  if (reason === TAXONOMY_SLUG_DUPLICATE_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_SLUG_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  if (reason === TAXONOMY_CYCLE_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_CYCLE_REASON,
      statusCode: 409,
    });
  }

  if (reason === TAXONOMY_HAS_DEPENDENCIES_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_HAS_DEPENDENCIES_REASON,
      statusCode: 409,
    });
  }

  return actionFailure(fallbackMessage, {
    reason,
    statusCode: 409,
  });
}

export async function listCategories(
  params: ListCategoriesParams = {},
): Promise<Paginated<CategoryDto>> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<Paginated<CategoryDto>>(
    `${TAXONOMY_BASE}/categories?${query}`,
  );
}

export async function listActiveCategoriesForSelect(): Promise<CategoryDto[]> {
  await assertSuperAdmin();
  const categories: CategoryDto[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await listCategories({
      page,
      limit: API_MAX_PAGE_LIMIT,
      isActive: true,
    });
    categories.push(...result.data);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);

  return categories;
}

export async function getCategoryById(id: string): Promise<CategoryDto | null> {
  await assertSuperAdmin();
  const result = await listCategories({ search: id, limit: 100 });
  const exact = result.data.find((category) => category.id === id);
  if (exact) {
    return exact;
  }
  return null;
}

export async function getCategoryByIdOrNotFound(id: string): Promise<CategoryDto> {
  const category = await getCategoryById(id);
  if (!category) {
    notFound();
  }
  return category;
}

export async function createCategory(
  input: CategoryMutationInput,
): Promise<ActionResult<CategoryMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<CategoryMutationResult>(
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
  revalidateCategoryPaths();
  return { ok: true, data: result.data };
}

export async function updateCategory(
  id: string,
  input: CategoryMutationInput,
): Promise<ActionResult<CategoryMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<CategoryMutationResult>(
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
  revalidateCategoryPaths();
  return { ok: true, data: result.data };
}

export async function toggleCategoryStatus(
  id: string,
  isActive: boolean,
): Promise<ActionResult<CategoryMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<CategoryMutationResult>(
    `${TAXONOMY_BASE}/categories/${id}/status`,
    'PATCH',
    { isActive },
  );
  if (!result.ok) {
    return actionFailure('Não foi possível atualizar o status.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCategoryPaths();
  return { ok: true, data: result.data };
}
