'use server';

import { revalidatePath } from 'next/cache';

import {
  actionFailure,
  type ActionResult,
} from '~/lib/action-result';
import { apiClient, apiMutateJson } from '~/lib/api-client';
import { assertFranchisee } from '~/lib/assert-role';

import { mapCityTaxonomyReasonToMessage } from '~/features/taxonomy-city/taxonomy-city-reason-messages';
import { TAXONOMY_SLUG_DUPLICATE_REASON } from '~/features/taxonomy/taxonomy.types';
import {
  TAXONOMY_LINK_SCOPE_REASON,
  type CityAttributeMutationInput,
  type CityAttributeMutationResult,
  type CityScopedPaginated,
  type ListCityAttributesParams,
  type ScopedAttributeDto,
  TAXONOMY_GLOBAL_READONLY_REASON,
} from '~/features/taxonomy-city/taxonomy-city.types';

const TAXONOMY_BASE = '/v1/franchisee/discovery/taxonomy';
const TAXONOMY_CITY_PATH = '/taxonomia-cidade';
const API_MAX_PAGE_LIMIT = 100;

function revalidateCityTaxonomyPaths(cityId: string) {
  revalidatePath(TAXONOMY_CITY_PATH);
  revalidatePath(`${TAXONOMY_CITY_PATH}/atributos`);
  revalidatePath(`${TAXONOMY_CITY_PATH}/categorias`);
  revalidatePath(`${TAXONOMY_CITY_PATH}?cidade=${cityId}`);
}

function buildListQuery(params: ListCityAttributesParams): string {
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
  return searchParams.toString();
}

function mapScopedAttribute(row: ScopedAttributeDto): ScopedAttributeDto {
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
    reason === TAXONOMY_GLOBAL_READONLY_REASON ||
    reason === TAXONOMY_LINK_SCOPE_REASON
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

export async function listCityAttributes(
  params: ListCityAttributesParams,
): Promise<CityScopedPaginated<ScopedAttributeDto>> {
  await assertFranchisee();
  const query = buildListQuery(params);
  const result = await apiClient.get<CityScopedPaginated<ScopedAttributeDto>>(
    `${TAXONOMY_BASE}/attributes?${query}`,
  );
  return {
    ...result,
    data: result.data.map(mapScopedAttribute),
  };
}

export async function createCityAttribute(
  input: CityAttributeMutationInput,
): Promise<ActionResult<CityAttributeMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityAttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes`,
    'POST',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível criar o atributo.',
      );
    }
    return actionFailure('Não foi possível criar o atributo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(input.cityId);
  return {
    ok: true,
    data: {
      attribute: mapScopedAttribute(result.data.attribute),
      staleCount: result.data.staleCount,
    },
  };
}

export async function updateCityAttribute(
  id: string,
  input: CityAttributeMutationInput,
): Promise<ActionResult<CityAttributeMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityAttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes/${id}`,
    'PATCH',
    input,
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível salvar o atributo.',
      );
    }
    return actionFailure('Não foi possível salvar o atributo.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(input.cityId);
  return {
    ok: true,
    data: {
      attribute: mapScopedAttribute(result.data.attribute),
      staleCount: result.data.staleCount,
    },
  };
}

export async function toggleCityAttributeStatus(
  cityId: string,
  id: string,
  isActive: boolean,
): Promise<ActionResult<CityAttributeMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityAttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes/${id}/status`,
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
      attribute: mapScopedAttribute(result.data.attribute),
      staleCount: result.data.staleCount,
    },
  };
}

export async function setCityAttributeActivation(
  cityId: string,
  id: string,
  isActive: boolean,
): Promise<ActionResult<CityAttributeMutationResult>> {
  await assertFranchisee();
  const result = await apiMutateJson<CityAttributeMutationResult>(
    `${TAXONOMY_BASE}/attributes/${id}/activation`,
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
      attribute: mapScopedAttribute(result.data.attribute),
      staleCount: result.data.staleCount,
    },
  };
}

export async function setCityAttributeCategories(
  cityId: string,
  attributeId: string,
  categoryIds: string[],
): Promise<
  ActionResult<{ attributeId: string; categoryIds: string[]; staleCount: number }>
> {
  await assertFranchisee();
  const result = await apiMutateJson<{ staleCount: number }>(
    `${TAXONOMY_BASE}/attributes/${attributeId}/categories`,
    'PUT',
    { cityId, categoryIds },
  );
  if (!result.ok) {
    if (result.status === 409) {
      return mapConflictFailure(
        result.payload.reason,
        'Não foi possível vincular categorias.',
      );
    }
    return actionFailure('Não foi possível vincular categorias.', {
      reason: result.payload.reason,
      statusCode: result.status,
    });
  }
  revalidateCityTaxonomyPaths(cityId);
  return {
    ok: true,
    data: {
      attributeId,
      categoryIds,
      staleCount: result.data.staleCount,
    },
  };
}
