'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertSuperAdmin } from '~/lib/assert-role';

import { mapTaxonomyReasonToMessage } from '~/features/taxonomy/taxonomy-reason-messages';
import {
  TAXONOMY_SLUG_DUPLICATE_REASON,
  type AttributeDto,
  type AttributeMutationInput,
  type AttributeMutationResult,
  type ListAttributesParams,
  type Paginated,
  type SetAttributeCategoriesResult,
} from '~/features/taxonomy/taxonomy.types';

const TAXONOMY_BASE = '/v1/admin/discovery/taxonomy';
const ATTRIBUTES_PATH = '/taxonomia/atributos';
const TAXONOMY_PATH = '/taxonomia';
const API_MAX_PAGE_LIMIT = 100;

function buildListQuery(params: ListAttributesParams): string {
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
  return searchParams.toString();
}

function revalidateAttributePaths() {
  revalidatePath(TAXONOMY_PATH);
  revalidatePath(ATTRIBUTES_PATH);
}

function mapSlugConflictFailure(
  reason: string | undefined,
  fallbackMessage: string,
): ActionResult<never> {
  if (reason === TAXONOMY_SLUG_DUPLICATE_REASON) {
    return actionFailure(mapTaxonomyReasonToMessage(reason), {
      reason: TAXONOMY_SLUG_DUPLICATE_REASON,
      statusCode: 409,
    });
  }

  return actionFailure(fallbackMessage, {
    reason,
    statusCode: 409,
  });
}

export async function listAttributes(
  params: ListAttributesParams = {},
): Promise<Paginated<AttributeDto>> {
  await assertSuperAdmin();
  const query = buildListQuery(params);
  return apiClient.get<Paginated<AttributeDto>>(
    `${TAXONOMY_BASE}/attributes?${query}`,
  );
}

export async function listActiveAttributesForSelect(): Promise<AttributeDto[]> {
  await assertSuperAdmin();
  const attributes: AttributeDto[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await listAttributes({
      page,
      limit: API_MAX_PAGE_LIMIT,
      isActive: true,
    });
    attributes.push(...result.data);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);

  return attributes;
}

export async function createAttribute(
  input: AttributeMutationInput,
): Promise<ActionResult<AttributeMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<AttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes`,
    'POST',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapSlugConflictFailure(
        result.payload.reason,
        'Não foi possível criar o atributo.',
      );
    }
    return actionFailure('Não foi possível criar o atributo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateAttributePaths();
  return { ok: true, data: result.data };
}

export async function updateAttribute(
  id: string,
  input: AttributeMutationInput,
): Promise<ActionResult<AttributeMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<AttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes/${id}`,
    'PATCH',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapSlugConflictFailure(
        result.payload.reason,
        'Não foi possível salvar o atributo.',
      );
    }
    return actionFailure('Não foi possível salvar o atributo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateAttributePaths();
  return { ok: true, data: result.data };
}

export async function toggleAttributeStatus(
  id: string,
  isActive: boolean,
): Promise<ActionResult<AttributeMutationResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<AttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes/${id}/status`,
    'PATCH',
    { isActive },
  );
  if (!result.ok) {
    return actionFailure('Não foi possível atualizar o status.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateAttributePaths();
  return { ok: true, data: result.data };
}

export async function setAttributeCategories(
  attributeId: string,
  categoryIds: string[],
): Promise<ActionResult<SetAttributeCategoriesResult>> {
  await assertSuperAdmin();
  const result = await apiMutateJson<SetAttributeCategoriesResult>(
    `${TAXONOMY_BASE}/attributes/${attributeId}/categories`,
    'PUT',
    { categoryIds },
  );
  if (!result.ok) {
    return actionFailure('Não foi possível salvar os vínculos.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateAttributePaths();
  return { ok: true, data: result.data };
}
